package com.collins.platform.gateway.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Lets merchant servers authenticate with a secret API key ({@code Authorization: Bearer sk_live_...}).
 * The key is exchanged with accounts-service for a short-lived access token, which replaces the key on the
 * request before the security filter chain runs, so downstream services only ever see JWTs. Exchanged tokens
 * are cached (by key hash) for about a minute, so a revoked key stops working within that window.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ApiKeyExchangeFilter implements WebFilter {

    private static final String KEY_PREFIX = "Bearer sk_";
    private static final Duration CACHE_MARGIN = Duration.ofSeconds(60);

    private record CachedToken(String token, Instant expiresAt) {
    }

    private final WebClient accounts;
    private final Map<String, CachedToken> cache = new ConcurrentHashMap<>();

    public ApiKeyExchangeFilter(@Value("${ACCOUNTS_URL:http://localhost:8084}") String accountsUrl) {
        this.accounts = WebClient.builder().baseUrl(accountsUrl).build();
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        String auth = exchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (auth == null || !auth.startsWith(KEY_PREFIX)) {
            return chain.filter(exchange);
        }
        String key = auth.substring("Bearer ".length()).trim();
        String cacheKey = sha256(key);
        CachedToken cached = cache.get(cacheKey);
        Mono<String> token = cached != null && cached.expiresAt().isAfter(Instant.now())
                ? Mono.just(cached.token())
                : exchangeKey(key).doOnNext(t -> cache.put(cacheKey, t)).map(CachedToken::token);
        return token
                .flatMap(jwt -> chain.filter(exchange.mutate()
                        .request(r -> r.headers(h -> h.set(HttpHeaders.AUTHORIZATION, "Bearer " + jwt)))
                        .build()))
                .onErrorResume(InvalidKey.class, e -> unauthorized(exchange));
    }

    @SuppressWarnings("unchecked")
    private Mono<CachedToken> exchangeKey(String key) {
        return accounts.post().uri("/internal/api-keys/exchange")
                .header("X-Api-Key", key)
                .retrieve()
                .bodyToMono(Map.class)
                .timeout(Duration.ofSeconds(5))
                .map(body -> {
                    Map<String, Object> payload = (Map<String, Object>) body.get("payload");
                    long ttl = ((Number) payload.get("expiresIn")).longValue();
                    return new CachedToken((String) payload.get("accessToken"),
                            Instant.now().plusSeconds(ttl).minus(CACHE_MARGIN));
                })
                .onErrorMap(WebClientResponseException.class, e -> new InvalidKey());
    }

    private static Mono<Void> unauthorized(ServerWebExchange exchange) {
        var response = exchange.getResponse();
        response.setStatusCode(HttpStatus.UNAUTHORIZED);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        byte[] body = """
                {"meta":{"status":"ERROR","errors":[{"code":"INVALID_API_KEY","message":"The API key is invalid or has been revoked"}]},"payload":null}
                """.trim().getBytes(StandardCharsets.UTF_8);
        return response.writeWith(Mono.just(response.bufferFactory().wrap(body)));
    }

    private static String sha256(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static final class InvalidKey extends RuntimeException {
        InvalidKey() {
            super(null, null, false, false);
        }
    }
}
