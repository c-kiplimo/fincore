package com.collins.platform.accounts.developer;

import com.collins.platform.commons.exception.BusinessRuleException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class WebhookSecurityTest {

    private final WebhookService strict = new WebhookService(null, null, null, null, false);

    @Test
    void signsWithHmacSha256() {
        // Known HMAC-SHA256 test vector (RFC 4231 style input).
        assertThat(WebhookService.sign("key", "The quick brown fox jumps over the lazy dog"))
                .isEqualTo("f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8");
    }

    @Test
    void rejectsPlainHttp() {
        assertThatThrownBy(() -> strict.validateUrl("http://example.com/hook"))
                .isInstanceOf(BusinessRuleException.class).hasMessageContaining("HTTPS");
    }

    @Test
    void rejectsInternalAddresses() {
        for (String url : new String[]{"https://127.0.0.1/hook", "https://10.0.0.5/hook", "https://192.168.1.1/x",
                "https://169.254.169.254/latest/meta-data"}) {
            assertThatThrownBy(() -> strict.validateUrl(url)).as(url).isInstanceOf(BusinessRuleException.class);
        }
    }

    @Test
    void developmentModeAllowsLocalReceivers() {
        WebhookService dev = new WebhookService(null, null, null, null, true);
        assertThatCode(() -> dev.validateUrl("http://localhost:4000/hook")).doesNotThrowAnyException();
    }

    @Test
    void apiKeysAreStoredAsSha256() {
        assertThat(ApiKeyService.sha256("abc"))
                .isEqualTo("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    }
}
