package com.collins.platform.accounts.auth;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.Map;

@Service
public class JwtService {

    private final SecretKey secretKey;
    private final long accessTokenExpirationMinutes;
    private final long refreshTokenExpirationDays;

    public JwtService(
            @Value("${jwt.secret:${JWT_SECRET:change-this-to-a-very-long-secret-key-for-production-use-minimum-256-bits}}") String secret,
            @Value("${jwt.access-token-expiration-minutes:60}") long accessTokenExpirationMinutes,
            @Value("${jwt.refresh-token-expiration-days:30}") long refreshTokenExpirationDays
    ) {
        this.secretKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.accessTokenExpirationMinutes = accessTokenExpirationMinutes;
        this.refreshTokenExpirationDays = refreshTokenExpirationDays;
    }

    public String generateAccessToken(String userId, String email, String role, String tenantId, String partyId) {
        Instant now = Instant.now();
        Instant expiration = now.plus(accessTokenExpirationMinutes, ChronoUnit.MINUTES);

        var builder = Jwts.builder()
                .subject(userId)
                .claim("email", email)
                .claim("role", role)
                .claim("tenant_id", tenantId)
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiration));
        // TenantFilter scopes row-level security by these claims.
        if (partyId != null && "MERCHANT".equals(role)) {
            builder.claim("merchantId", partyId);
        } else if (partyId != null && "CUSTOMER".equals(role)) {
            builder.claim("individualId", partyId);
        }
        return builder.signWith(secretKey, Jwts.SIG.HS256).compact();
    }

    /** Short-lived token for a non-interactive caller (for example a merchant server using an API key). */
    public String generateServiceToken(String subject, String role, String partyId, long ttlSeconds) {
        Instant now = Instant.now();
        var builder = Jwts.builder()
                .subject(subject)
                .claim("role", role)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(ttlSeconds)));
        if ("MERCHANT".equals(role)) {
            builder.claim("merchantId", partyId);
        } else if ("CUSTOMER".equals(role)) {
            builder.claim("individualId", partyId);
        }
        return builder.signWith(secretKey, Jwts.SIG.HS256).compact();
    }

    public String generateRefreshToken(String userId) {
        Instant now = Instant.now();
        Instant expiration = now.plus(refreshTokenExpirationDays, ChronoUnit.DAYS);

        return Jwts.builder()
                .subject(userId)
                .claim("type", "refresh")
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiration))
                .signWith(secretKey, Jwts.SIG.HS256)
                .compact();
    }

    /**
     * Verifies an access token and returns its subject (the user id).
     * Throws {@link io.jsonwebtoken.JwtException} if the token is invalid, expired or not an access token.
     */
    public String verifyAccessToken(String token) {
        var claims = Jwts.parser().verifyWith(secretKey).build().parseSignedClaims(token).getPayload();
        if ("refresh".equals(claims.get("type", String.class))) {
            throw new io.jsonwebtoken.JwtException("Refresh tokens cannot be used for API calls");
        }
        return claims.getSubject();
    }

    public long getAccessTokenExpirationSeconds() {
        return accessTokenExpirationMinutes * 60;
    }
}
