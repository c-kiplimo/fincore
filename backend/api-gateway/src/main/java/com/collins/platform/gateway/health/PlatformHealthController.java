package com.collins.platform.gateway.health;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Platform status for operators: probes every downstream service's actuator health endpoint in parallel.
 * Secured by the gateway's ADMIN rule on {@code /v1/admin/**}.
 */
@RestController
public class PlatformHealthController {

    public record ServiceStatus(String name, String status, String url, Long responseTime, Instant lastChecked) {
    }

    public record PlatformHealth(List<ServiceStatus> services, String overallStatus) {
    }

    private static final Duration TIMEOUT = Duration.ofSeconds(3);

    private final WebClient client = WebClient.builder().build();
    private final Map<String, String> services = new LinkedHashMap<>();

    public PlatformHealthController(@Value("${LEDGER_URL:http://localhost:8081}") String ledger,
                                    @Value("${PRICING_URL:http://localhost:8082}") String pricing,
                                    @Value("${PAYMENTS_URL:http://localhost:8083}") String payments,
                                    @Value("${ACCOUNTS_URL:http://localhost:8084}") String accounts,
                                    @Value("${PAYOUTS_URL:http://localhost:8085}") String payouts,
                                    @Value("${LENDING_URL:http://localhost:8086}") String lending,
                                    @Value("${RECONCILIATION_URL:http://localhost:8087}") String reconciliation) {
        services.put("ledger-service", ledger);
        services.put("pricing-service", pricing);
        services.put("payments-service", payments);
        services.put("accounts-service", accounts);
        services.put("payouts-service", payouts);
        services.put("lending-service", lending);
        services.put("reconciliation-service", reconciliation);
    }

    @GetMapping("/v1/admin/health")
    public Mono<Map<String, Object>> health() {
        return Flux.fromIterable(services.entrySet())
                .flatMapSequential(e -> probe(e.getKey(), e.getValue()))
                .collectList()
                .map(list -> {
                    long up = list.stream().filter(s -> "UP".equals(s.status())).count();
                    String overall = up == list.size() ? "HEALTHY" : up == 0 ? "DOWN" : "DEGRADED";
                    // Same {meta, payload} envelope the services use.
                    return Map.of("meta", Map.of("status", "OK", "timestamp", Instant.now().toString()),
                            "payload", new PlatformHealth(list, overall));
                });
    }

    private Mono<ServiceStatus> probe(String name, String baseUrl) {
        long start = System.nanoTime();
        return client.get().uri(baseUrl + "/actuator/health")
                .retrieve()
                .bodyToMono(Map.class)
                .timeout(TIMEOUT)
                .map(body -> String.valueOf(body.get("status")))
                .onErrorReturn("DOWN")
                .map(status -> new ServiceStatus(name, "UP".equals(status) ? "UP" : "DOWN", baseUrl,
                        Duration.ofNanos(System.nanoTime() - start).toMillis(), Instant.now()));
    }
}
