package com.collins.platform.accounts.developer;

import com.collins.platform.commons.events.EventEnvelope;
import com.collins.platform.commons.events.EventReader;
import com.collins.platform.commons.events.Topics;
import com.collins.platform.commons.exception.BusinessRuleException;
import com.collins.platform.commons.exception.NotFoundException;
import com.collins.platform.commons.jdbc.Ids;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Merchant webhooks: endpoint configuration, signed delivery of platform events and retries.
 *
 * <p>Platform events arrive from Kafka and become rows in {@code webhook_deliveries}; a scheduler sends due
 * rows with exponential backoff. Each request carries {@code FinCore-Signature: t=<unix>,v1=<hex>}, an
 * HMAC-SHA256 of {@code "<t>.<body>"} with the endpoint secret, so receivers can verify origin and freshness.
 */
@Service
public class WebhookService {

    public record WebhookConfig(String id, String url, List<String> events, String status, String secret,
                                Instant lastDeliveryAt, Instant createdAt, Instant updatedAt) {
    }

    public record WebhookEvent(String id, String type, String url, String payload, String status, int attempts,
                               Integer responseStatus, String responseBody, String failureReason,
                               Instant deliveredAt, Instant createdAt) {
    }

    /** Kafka topic to public event type. */
    static final Map<String, String> EVENT_TYPES = Map.of(
            Topics.PAYMENT_CAPTURED, "payment.captured",
            Topics.PAYMENT_REFUNDED, "payment.refunded",
            Topics.DISPUTE_OPENED, "dispute.opened",
            Topics.PAYOUT_COMPLETED, "payout.completed",
            Topics.PAYOUT_FAILED, "payout.failed");

    public static final Set<String> SUPPORTED_EVENTS = Set.copyOf(EVENT_TYPES.values());

    private static final Logger log = LoggerFactory.getLogger(WebhookService.class);
    private static final int MAX_ATTEMPTS = 8;
    private static final int BATCH = 20;

    private final JdbcClient db;
    private final EventReader events;
    private final ObjectMapper mapper;
    private final TransactionTemplate tx;
    private final boolean allowInsecureUrls;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();
    private final SecureRandom random = new SecureRandom();

    public WebhookService(JdbcClient db, EventReader events, ObjectMapper mapper, TransactionTemplate tx,
                          @Value("${platform.webhooks.allow-insecure-urls:false}") boolean allowInsecureUrls) {
        this.db = db;
        this.events = events;
        this.mapper = mapper;
        this.tx = tx;
        this.allowInsecureUrls = allowInsecureUrls;
    }

    // ---------------------------------------------------------------- configuration

    public Optional<WebhookConfig> config(String merchantId) {
        return db.sql("select * from webhook_endpoints where merchant_id = ?").param(merchantId)
                .query(WebhookService::mapConfig).optional();
    }

    public WebhookConfig configure(String merchantId, String url, List<String> requestedEvents, String status) {
        WebhookConfig existing = config(merchantId).orElse(null);
        String newUrl = url != null ? url.trim() : existing != null ? existing.url() : null;
        if (newUrl == null || newUrl.isBlank()) {
            throw new BusinessRuleException("WEBHOOK_URL_REQUIRED", "A webhook URL is required");
        }
        validateUrl(newUrl);
        List<String> newEvents = requestedEvents != null ? requestedEvents
                : existing != null ? existing.events() : List.copyOf(SUPPORTED_EVENTS);
        List<String> unknown = newEvents.stream().filter(e -> !SUPPORTED_EVENTS.contains(e)).toList();
        if (!unknown.isEmpty()) {
            throw new BusinessRuleException("UNKNOWN_WEBHOOK_EVENT", "Unsupported events: " + unknown);
        }
        String newStatus = status != null ? status : existing != null ? existing.status() : "ACTIVE";
        if (!newStatus.equals("ACTIVE") && !newStatus.equals("INACTIVE")) {
            throw new BusinessRuleException("INVALID_STATUS", "Status must be ACTIVE or INACTIVE");
        }
        if (existing == null) {
            db.sql("""
                    insert into webhook_endpoints(merchant_id, id, url, events, status, secret)
                    values (?, ?, ?, ?, ?, ?)
                    """).params(merchantId, Ids.newId("we"), newUrl, String.join(",", newEvents), newStatus, newSecret())
                    .update();
        } else {
            db.sql("update webhook_endpoints set url = ?, events = ?, status = ?, updated_at = now() where merchant_id = ?")
                    .params(newUrl, String.join(",", newEvents), newStatus, merchantId).update();
        }
        return config(merchantId).orElseThrow();
    }

    public List<WebhookEvent> deliveries(String merchantId, int limit) {
        return db.sql("select * from webhook_deliveries where merchant_id = ? order by created_at desc limit ?")
                .params(merchantId, Math.min(Math.max(limit, 1), 200)).query(WebhookService::mapDelivery).list();
    }

    /** Sends a {@code webhook.test} event right away and returns the delivery outcome. */
    public WebhookEvent sendTest(String merchantId) {
        WebhookConfig cfg = config(merchantId)
                .orElseThrow(() -> new NotFoundException("Webhook endpoint for merchant", merchantId));
        ObjectNode data = mapper.createObjectNode().put("message", "Test event from FinCore");
        String id = enqueue(merchantId, cfg.url(), "evt_test_" + Ids.newId("t"), "webhook.test", data);
        attempt(id);
        return db.sql("select * from webhook_deliveries where id = ?").param(id).query(WebhookService::mapDelivery).single();
    }

    // ---------------------------------------------------------------- intake from Kafka

    @KafkaListener(topics = {Topics.PAYMENT_CAPTURED, Topics.PAYMENT_REFUNDED, Topics.DISPUTE_OPENED,
            Topics.PAYOUT_COMPLETED, Topics.PAYOUT_FAILED}, groupId = "accounts-service-webhooks")
    public void onPlatformEvent(ConsumerRecord<String, String> record) {
        String type = EVENT_TYPES.get(record.topic());
        String merchantId = record.key();
        if (type == null || merchantId == null) {
            return;
        }
        WebhookConfig cfg = config(merchantId).orElse(null);
        if (cfg == null || !"ACTIVE".equals(cfg.status()) || !cfg.events().contains(type)) {
            return;
        }
        EventEnvelope envelope = events.read(record.value());
        enqueue(merchantId, cfg.url(), envelope.meta().eventId(), type, envelope.payload());
    }

    private String enqueue(String merchantId, String url, String eventId, String type, Object data) {
        String id = Ids.newId("whd");
        ObjectNode body = mapper.createObjectNode();
        body.put("id", eventId);
        body.put("type", type);
        body.put("created", Instant.now().toString());
        body.set("data", mapper.valueToTree(data));
        // The unique (merchant_id, event_id) constraint makes redelivered Kafka messages a no-op.
        db.sql("""
                insert into webhook_deliveries(id, merchant_id, event_id, event_type, url, payload)
                values (?, ?, ?, ?, ?, ?) on conflict (merchant_id, event_id) do nothing
                """).params(id, merchantId, eventId, type, url, body.toString()).update();
        return id;
    }

    // ---------------------------------------------------------------- delivery

    @Scheduled(fixedDelayString = "${platform.webhooks.poll-interval-ms:5000}")
    public void deliverDue() {
        List<String> due = tx.execute(s -> db.sql("""
                select id from webhook_deliveries where status = 'PENDING' and next_attempt_at <= now()
                order by next_attempt_at limit ? for update skip locked
                """).param(BATCH).query(String.class).list());
        if (due != null) {
            due.forEach(this::attempt);
        }
    }

    void attempt(String deliveryId) {
        record Row(String merchantId, String url, String payload, int attempts) {
        }
        Row row = db.sql("select merchant_id, url, payload, attempts from webhook_deliveries where id = ? and status = 'PENDING'")
                .param(deliveryId)
                .query((rs, i) -> new Row(rs.getString(1), rs.getString(2), rs.getString(3), rs.getInt(4)))
                .optional().orElse(null);
        if (row == null) {
            return;
        }
        String secret = db.sql("select secret from webhook_endpoints where merchant_id = ?").param(row.merchantId())
                .query(String.class).optional().orElse(null);
        int attempts = row.attempts() + 1;
        Integer status = null;
        String responseBody = null;
        String failure = null;
        try {
            if (secret == null) {
                throw new IllegalStateException("Webhook endpoint was removed");
            }
            validateUrl(row.url());
            long t = Instant.now().getEpochSecond();
            HttpRequest request = HttpRequest.newBuilder(URI.create(row.url()))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json")
                    .header("User-Agent", "FinCore-Webhooks/1.0")
                    .header("FinCore-Signature", "t=" + t + ",v1=" + sign(secret, t + "." + row.payload()))
                    .POST(HttpRequest.BodyPublishers.ofString(row.payload()))
                    .build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            status = response.statusCode();
            responseBody = truncate(response.body());
            if (status / 100 != 2) {
                failure = "Endpoint answered HTTP " + status;
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            failure = "Interrupted";
        } catch (Exception e) {
            failure = truncate(e.getClass().getSimpleName() + ": " + e.getMessage());
        }

        if (failure == null) {
            db.sql("""
                    update webhook_deliveries set status = 'DELIVERED', attempts = ?, response_status = ?, response_body = ?,
                        failure_reason = null, delivered_at = now() where id = ?
                    """).params(attempts, status, responseBody, deliveryId).update();
            db.sql("update webhook_endpoints set last_delivery_at = now() where merchant_id = ?").param(row.merchantId()).update();
        } else {
            boolean giveUp = attempts >= MAX_ATTEMPTS;
            long backoffSeconds = (long) Math.min(3600, 10 * Math.pow(2, attempts - 1));
            db.sql("""
                    update webhook_deliveries set status = ?, attempts = ?, response_status = ?, response_body = ?,
                        failure_reason = ?, next_attempt_at = now() + make_interval(secs => ?) where id = ?
                    """).params(giveUp ? "FAILED" : "PENDING", attempts, status, responseBody, failure, backoffSeconds, deliveryId)
                    .update();
            log.warn("Webhook delivery {} attempt {} failed: {}", deliveryId, attempts, failure);
        }
    }

    // ---------------------------------------------------------------- helpers

    /** HTTPS only, and never to loopback, link-local or private networks (prevents SSRF into the cluster). */
    void validateUrl(String url) {
        URI uri;
        try {
            uri = URI.create(url);
        } catch (IllegalArgumentException e) {
            throw new BusinessRuleException("INVALID_WEBHOOK_URL", "The webhook URL is not a valid URL");
        }
        if (allowInsecureUrls) {
            return;
        }
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null) {
            throw new BusinessRuleException("INVALID_WEBHOOK_URL", "Webhook URLs must use HTTPS");
        }
        try {
            for (InetAddress address : InetAddress.getAllByName(uri.getHost())) {
                if (address.isLoopbackAddress() || address.isSiteLocalAddress() || address.isLinkLocalAddress()
                        || address.isAnyLocalAddress() || address.isMulticastAddress()) {
                    throw new BusinessRuleException("INVALID_WEBHOOK_URL", "Webhook URLs must point to a public host");
                }
            }
        } catch (UnknownHostException e) {
            throw new BusinessRuleException("INVALID_WEBHOOK_URL", "The webhook host could not be resolved");
        }
    }

    static String sign(String secret, String message) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(message.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private String newSecret() {
        byte[] bytes = new byte[24];
        random.nextBytes(bytes);
        return "whsec_" + HexFormat.of().formatHex(bytes);
    }

    private static String truncate(String s) {
        return s == null ? null : s.length() > 2000 ? s.substring(0, 2000) : s;
    }

    private static WebhookConfig mapConfig(java.sql.ResultSet rs, int i) throws java.sql.SQLException {
        String events = rs.getString("events");
        return new WebhookConfig(rs.getString("id"), rs.getString("url"),
                events == null || events.isBlank() ? List.of() : Arrays.asList(events.split(",")),
                rs.getString("status"), rs.getString("secret"), ts(rs, "last_delivery_at"),
                rs.getTimestamp("created_at").toInstant(), ts(rs, "updated_at"));
    }

    private static WebhookEvent mapDelivery(java.sql.ResultSet rs, int i) throws java.sql.SQLException {
        return new WebhookEvent(rs.getString("id"), rs.getString("event_type"), rs.getString("url"), rs.getString("payload"),
                rs.getString("status"), rs.getInt("attempts"), rs.getObject("response_status", Integer.class),
                rs.getString("response_body"),
                rs.getString("failure_reason"), ts(rs, "delivered_at"), rs.getTimestamp("created_at").toInstant());
    }

    private static Instant ts(java.sql.ResultSet rs, String column) throws java.sql.SQLException {
        var t = rs.getTimestamp(column);
        return t == null ? null : t.toInstant();
    }
}
