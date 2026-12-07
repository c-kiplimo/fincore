package com.collins.platform.accounts.admin;

import com.collins.platform.commons.api.ApiRequest;
import com.collins.platform.commons.api.ApiResponse;
import com.collins.platform.commons.exception.NotFoundException;
import com.collins.platform.commons.http.ServiceClient;
import com.collins.platform.commons.http.ServiceClientFactory;
import com.collins.platform.commons.security.Access;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Back-office merchant management: listing with volume, suspension and reactivation. */
@RestController
public class AdminMerchantController {

    public record MerchantListItem(String id, String name, String country, String entityId, String settlementCurrency,
                                   String status, long totalRevenue, long transactionCount, Instant createdAt) {
    }

    /** Captured volume per merchant, from payments-service. */
    public record MerchantVolume(String merchantId, long capturedMinor, long count) {
    }

    public record StatusChange(String reason) {
    }

    private static final Logger log = LoggerFactory.getLogger(AdminMerchantController.class);

    private final JdbcClient db;
    private final ServiceClient payments;

    public AdminMerchantController(JdbcClient db, ServiceClientFactory clients,
                                   @Value("${platform.services.payments-url}") String paymentsUrl) {
        this.db = db;
        this.payments = clients.create("payments-service", paymentsUrl);
    }

    @GetMapping("/v1/admin/merchants")
    public ApiResponse<List<MerchantListItem>> list(@RequestParam(required = false) String status,
                                                    @RequestParam(required = false) String search) {
        Access.requireAdmin();
        Map<String, MerchantVolume> volume = volumes();
        String term = search == null || search.isBlank() ? null : "%" + search.trim().toLowerCase() + "%";
        List<MerchantListItem> items = db.sql("""
                select id, name, country, entity_id, settlement_currency, status, created_at from merchants
                where (cast(:status as varchar) is null or status = :status)
                  and (cast(:term as varchar) is null or lower(name) like :term or lower(id) like :term)
                order by created_at desc limit 500
                """)
                .param("status", status == null || status.isBlank() ? null : status)
                .param("term", term)
                .query((rs, i) -> {
                    String id = rs.getString("id");
                    MerchantVolume v = volume.get(id);
                    return new MerchantListItem(id, rs.getString("name"), rs.getString("country"), rs.getString("entity_id"),
                            rs.getString("settlement_currency"), rs.getString("status"),
                            v == null ? 0 : v.capturedMinor(), v == null ? 0 : v.count(),
                            rs.getTimestamp("created_at").toInstant());
                })
                .list();
        return ApiResponse.ok(items);
    }

    public record MerchantSummary(long total, long active) {
    }

    @GetMapping("/v1/admin/merchants/summary")
    public ApiResponse<MerchantSummary> summary() {
        Access.requireAdmin();
        return ApiResponse.ok(db.sql("select count(*), count(*) filter (where status = 'ACTIVE') from merchants")
                .query((rs, i) -> new MerchantSummary(rs.getLong(1), rs.getLong(2))).single());
    }

    @PostMapping("/v1/admin/merchants/{merchantId}/suspend")
    public ApiResponse<Void> suspend(@PathVariable String merchantId, @RequestBody(required = false) ApiRequest<StatusChange> request) {
        Access.requireAdmin();
        setStatus(merchantId, "SUSPENDED");
        log.info("Merchant {} suspended: {}", merchantId, request == null || request.payload() == null ? "" : request.payload().reason());
        return ApiResponse.ok(null);
    }

    @PostMapping("/v1/admin/merchants/{merchantId}/activate")
    public ApiResponse<Void> activate(@PathVariable String merchantId) {
        Access.requireAdmin();
        setStatus(merchantId, "ACTIVE");
        return ApiResponse.ok(null);
    }

    private void setStatus(String merchantId, String status) {
        int updated = db.sql("update merchants set status = ? where id = ?").params(status, merchantId).update();
        if (updated == 0) {
            throw new NotFoundException("Merchant", merchantId);
        }
    }

    /** Volume figures are a nice-to-have: the list still works if payments-service is unavailable. */
    private Map<String, MerchantVolume> volumes() {
        try {
            return payments.getList("/v1/payment-intents/stats/by-merchant", MerchantVolume.class).stream()
                    .collect(Collectors.toMap(MerchantVolume::merchantId, Function.identity()));
        } catch (RuntimeException e) {
            log.warn("Could not load merchant volumes from payments-service: {}", e.getMessage());
            return Map.of();
        }
    }
}
