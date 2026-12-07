package com.collins.platform.accounts.developer;

import com.collins.platform.accounts.developer.ApiKeyService.ApiKey;
import com.collins.platform.accounts.developer.ApiKeyService.CreatedApiKey;
import com.collins.platform.accounts.developer.ApiKeyService.ExchangedToken;
import com.collins.platform.accounts.developer.WebhookService.WebhookConfig;
import com.collins.platform.accounts.developer.WebhookService.WebhookEvent;
import com.collins.platform.commons.api.ApiRequest;
import com.collins.platform.commons.api.ApiResponse;
import com.collins.platform.commons.exception.NotFoundException;
import com.collins.platform.commons.security.Access;
import com.collins.platform.commons.security.TenantInfo;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Merchant developer settings: secret API keys and webhook endpoints. */
@RestController
public class DeveloperController {

    public record CreateApiKeyRequest(@NotBlank @Size(max = 100) String name) {
    }

    public record UpdateWebhookRequest(String url, List<String> events, String status) {
    }

    private final ApiKeyService apiKeys;
    private final WebhookService webhooks;

    public DeveloperController(ApiKeyService apiKeys, WebhookService webhooks) {
        this.apiKeys = apiKeys;
        this.webhooks = webhooks;
    }

    // ---------- API keys ----------

    @GetMapping("/v1/api-keys")
    public ApiResponse<List<ApiKey>> listKeys() {
        return ApiResponse.ok(apiKeys.list(currentMerchant()));
    }

    @PostMapping("/v1/api-keys")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CreatedApiKey> createKey(@Valid @RequestBody ApiRequest<CreateApiKeyRequest> request) {
        if (isApiKeyCaller()) {
            throw new Access.ForbiddenException("API keys cannot create other API keys");
        }
        return ApiResponse.ok(apiKeys.create(currentMerchant(), request.payload().name()));
    }

    @DeleteMapping("/v1/api-keys/{keyId}")
    public ApiResponse<Void> revokeKey(@PathVariable String keyId) {
        apiKeys.revoke(currentMerchant(), keyId);
        return ApiResponse.ok(null);
    }

    /**
     * Exchanges a secret key for a short-lived access token. Called by the gateway over the internal network;
     * it is not routed publicly, and the key itself is the credential.
     */
    @PostMapping("/internal/api-keys/exchange")
    public ApiResponse<ExchangedToken> exchange(@RequestHeader("X-Api-Key") String secretKey) {
        return ApiResponse.ok(apiKeys.exchange(secretKey));
    }

    // ---------- webhooks ----------

    @GetMapping("/v1/webhooks/config")
    public ApiResponse<WebhookConfig> webhookConfig() {
        String merchantId = currentMerchant();
        return ApiResponse.ok(webhooks.config(merchantId)
                .orElseThrow(() -> new NotFoundException("Webhook endpoint for merchant", merchantId)));
    }

    @PutMapping("/v1/webhooks/config")
    public ApiResponse<WebhookConfig> updateWebhook(@RequestBody ApiRequest<UpdateWebhookRequest> request) {
        UpdateWebhookRequest p = request.payload();
        return ApiResponse.ok(webhooks.configure(currentMerchant(), p.url(), p.events(), p.status()));
    }

    @GetMapping("/v1/webhooks/events")
    public ApiResponse<List<WebhookEvent>> webhookEvents(@RequestParam(defaultValue = "50") int limit) {
        return ApiResponse.ok(webhooks.deliveries(currentMerchant(), limit));
    }

    @PostMapping("/v1/webhooks/test")
    public ApiResponse<WebhookEvent> testWebhook() {
        return ApiResponse.ok(webhooks.sendTest(currentMerchant()));
    }

    /** These endpoints act on the caller's own merchant account. */
    private static String currentMerchant() {
        TenantInfo caller = Access.caller()
                .orElseThrow(() -> new Access.ForbiddenException("A signed-in merchant is required"));
        if (!caller.isMerchant()) {
            throw new Access.ForbiddenException("Only merchant users can manage developer settings");
        }
        return caller.getMerchantId();
    }

    private static boolean isApiKeyCaller() {
        return Access.caller().map(t -> t.getUserId() != null && t.getUserId().startsWith("apikey:")).orElse(false);
    }
}
