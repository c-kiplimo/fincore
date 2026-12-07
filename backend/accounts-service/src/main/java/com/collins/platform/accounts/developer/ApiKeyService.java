package com.collins.platform.accounts.developer;

import com.collins.platform.accounts.auth.JwtService;
import com.collins.platform.commons.exception.NotFoundException;
import com.collins.platform.commons.exception.PlatformException;
import com.collins.platform.commons.jdbc.Ids;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;

/**
 * Secret API keys for merchant servers. A key is shown once at creation; only its SHA-256 hash is stored.
 * The gateway exchanges a key for a short-lived access token, so services only ever see JWTs.
 */
@Service
public class ApiKeyService {

    public record ApiKey(String id, String merchantId, String name, String keyPrefix, String status,
                         Instant createdAt, Instant lastUsedAt, Instant revokedAt) {
    }

    public record CreatedApiKey(ApiKey apiKey, String secretKey) {
    }

    public record ExchangedToken(String accessToken, long expiresIn, String merchantId) {
    }

    private static final String KEY_PREFIX = "sk_live_";
    private static final char[] ALPHABET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".toCharArray();
    // Short, so a revoked key stops working within about a minute (the gateway caches exchanged tokens).
    private static final long TOKEN_TTL_SECONDS = 120;

    private final JdbcClient db;
    private final JwtService jwt;
    private final SecureRandom random = new SecureRandom();

    public ApiKeyService(JdbcClient db, JwtService jwt) {
        this.db = db;
        this.jwt = jwt;
    }

    public CreatedApiKey create(String merchantId, String name) {
        StringBuilder secret = new StringBuilder(KEY_PREFIX);
        for (int i = 0; i < 40; i++) {
            secret.append(ALPHABET[random.nextInt(ALPHABET.length)]);
        }
        String key = secret.toString();
        String id = Ids.newId("key");
        String prefix = key.substring(0, KEY_PREFIX.length() + 6);
        db.sql("insert into api_keys(id, merchant_id, name, key_prefix, key_hash) values (?, ?, ?, ?, ?)")
                .params(id, merchantId, name.trim(), prefix, sha256(key))
                .update();
        return new CreatedApiKey(get(merchantId, id), key);
    }

    public List<ApiKey> list(String merchantId) {
        return db.sql("select * from api_keys where merchant_id = ? order by created_at desc")
                .param(merchantId).query(ApiKeyService::map).list();
    }

    public void revoke(String merchantId, String keyId) {
        int updated = db.sql("""
                update api_keys set status = 'REVOKED', revoked_at = now()
                where id = ? and merchant_id = ? and status = 'ACTIVE'
                """).params(keyId, merchantId).update();
        if (updated == 0) {
            get(merchantId, keyId); // 404 if it does not exist; otherwise it was already revoked
        }
    }

    /** Verifies a secret key and issues a short-lived merchant access token for it. */
    public ExchangedToken exchange(String secretKey) {
        if (secretKey == null || !secretKey.startsWith(KEY_PREFIX)) {
            throw invalidKey();
        }
        record Match(String id, String merchantId) {
        }
        Match match = db.sql("select id, merchant_id from api_keys where key_hash = ? and status = 'ACTIVE'")
                .param(sha256(secretKey))
                .query((rs, i) -> new Match(rs.getString("id"), rs.getString("merchant_id")))
                .optional()
                .orElseThrow(ApiKeyService::invalidKey);
        db.sql("update api_keys set last_used_at = now() where id = ?").param(match.id()).update();
        String token = jwt.generateServiceToken("apikey:" + match.id(), "MERCHANT", match.merchantId(), TOKEN_TTL_SECONDS);
        return new ExchangedToken(token, TOKEN_TTL_SECONDS, match.merchantId());
    }

    private ApiKey get(String merchantId, String keyId) {
        return db.sql("select * from api_keys where id = ? and merchant_id = ?")
                .params(keyId, merchantId).query(ApiKeyService::map).optional()
                .orElseThrow(() -> new NotFoundException("API key", keyId));
    }

    private static ApiKey map(java.sql.ResultSet rs, int i) throws java.sql.SQLException {
        return new ApiKey(rs.getString("id"), rs.getString("merchant_id"), rs.getString("name"), rs.getString("key_prefix"),
                rs.getString("status"), rs.getTimestamp("created_at").toInstant(), instant(rs, "last_used_at"),
                instant(rs, "revoked_at"));
    }

    private static Instant instant(java.sql.ResultSet rs, String column) throws java.sql.SQLException {
        var ts = rs.getTimestamp(column);
        return ts == null ? null : ts.toInstant();
    }

    private static PlatformException invalidKey() {
        return new PlatformException("INVALID_API_KEY", "The API key is invalid or has been revoked", 401);
    }

    static String sha256(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
