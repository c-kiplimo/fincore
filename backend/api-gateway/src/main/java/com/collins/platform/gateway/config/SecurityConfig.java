package com.collins.platform.gateway.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.NimbusReactiveJwtDecoder;
import org.springframework.security.oauth2.jwt.ReactiveJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsWebFilter;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;
import reactor.core.publisher.Mono;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;

/**
 * Edge security. Every /v1 call needs an access token issued by accounts-service ({@code /v1/auth/login}),
 * verified here with the shared HMAC secret. Coarse role rules live here; ownership of individual
 * merchants, customers and wallets is enforced inside each service.
 *
 * <p>{@code GATEWAY_SECURITY_ENABLED=false} turns all of this off for local experiments only.
 */
@Configuration
@EnableWebFluxSecurity
public class SecurityConfig {

    /** Back-office APIs: ledger, reconciliation, lending operations, settlements, pricing rules. */
    private static final String[] ADMIN_PATHS = {
            "/v1/admin/**", "/v1/entities/**", "/v1/transactions/**", "/v1/consolidation",
            "/v1/reconciliation-runs/**", "/v1/statement-lines/**", "/v1/safeguarding/**",
            "/v1/loan-products/**", "/v1/loans/**", "/v1/lending-jobs/**", "/v1/recovery-cases/**",
            "/v1/settlements/**", "/v1/reserves/**", "/v1/fee-plans/**", "/v1/tax-rules/**",
    };

    @Bean
    public SecurityWebFilterChain security(ServerHttpSecurity http,
                                           @Value("${gateway.security.enabled:true}") boolean enabled) {
        http.csrf(ServerHttpSecurity.CsrfSpec::disable)
            .httpBasic(ServerHttpSecurity.HttpBasicSpec::disable)
            .formLogin(ServerHttpSecurity.FormLoginSpec::disable);
        if (!enabled) {
            http.authorizeExchange(ex -> ex.anyExchange().permitAll());
            return http.build();
        }
        http.authorizeExchange(ex -> ex
                .pathMatchers(HttpMethod.OPTIONS).permitAll()
                .pathMatchers("/actuator/health/**", "/actuator/health", "/actuator/info").permitAll()
                .pathMatchers(HttpMethod.POST, "/v1/auth/login").permitAll()
                .pathMatchers("/v1/auth/register").hasRole("ADMIN")
                .pathMatchers(HttpMethod.POST, "/v1/merchants", "/v1/individuals").hasRole("ADMIN")
                .pathMatchers(HttpMethod.POST, "/v1/payment-intents/*/disputes", "/v1/disputes/*/resolve").hasRole("ADMIN")
                .pathMatchers(ADMIN_PATHS).hasRole("ADMIN")
                .pathMatchers("/actuator/**").hasRole("ADMIN")
                .anyExchange().authenticated())
            .oauth2ResourceServer(o -> o.jwt(jwt -> jwt.jwtAuthenticationConverter(roleConverter())));
        return http.build();
    }

    @Bean
    public ReactiveJwtDecoder jwtDecoder(@Value("${gateway.security.jwt-secret}") String secret) {
        byte[] key = secret.getBytes(StandardCharsets.UTF_8);
        if (key.length < 32) {
            throw new IllegalStateException("JWT_SECRET must be at least 32 bytes for HS256");
        }
        return NimbusReactiveJwtDecoder.withSecretKey(new SecretKeySpec(key, "HmacSHA256"))
                .macAlgorithm(MacAlgorithm.HS256)
                .build();
    }

    /** Maps the token's {@code role} claim (ADMIN, MERCHANT, CUSTOMER) to a Spring authority. */
    private static Converter<Jwt, Mono<AbstractAuthenticationToken>> roleConverter() {
        return jwt -> {
            if ("refresh".equals(jwt.getClaimAsString("type"))) {
                return Mono.error(new org.springframework.security.oauth2.jwt.BadJwtException("Refresh token used as access token"));
            }
            String role = jwt.getClaimAsString("role");
            List<SimpleGrantedAuthority> authorities = role == null ? List.of()
                    : List.of(new SimpleGrantedAuthority("ROLE_" + role.toUpperCase()));
            return Mono.just(new JwtAuthenticationToken(jwt, authorities, jwt.getSubject()));
        };
    }

    @Bean
    public CorsWebFilter corsWebFilter(@Value("${gateway.cors.allowed-origins}") String allowedOrigins) {
        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOrigins(Arrays.stream(allowedOrigins.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList());
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
        cors.setAllowedHeaders(List.of("Authorization", "Content-Type", "Idempotency-Key", "Platform-Version", "X-Request-Id"));
        cors.setExposedHeaders(List.of("X-Request-Id", "X-RateLimit-Remaining", "X-RateLimit-Reset"));
        cors.setAllowCredentials(true);
        cors.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", cors);
        return new CorsWebFilter(source);
    }
}
