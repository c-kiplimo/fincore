package com.collins.platform.commons.security;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AccessTest {

    @AfterEach
    void clear() {
        TenantContext.clear();
    }

    @Test
    void internalCallsAreTrusted() {
        assertThat(Access.isInternal()).isTrue();
        assertThatCode(Access::requireAdmin).doesNotThrowAnyException();
        assertThatCode(() -> Access.requireMerchant("mer_1")).doesNotThrowAnyException();
        assertThat(Access.scopeToMerchant(null)).isNull();
    }

    @Test
    void merchantSeesOnlyItsOwnData() {
        TenantContext.setTenantInfo(TenantInfo.forMerchant("mer_1", "usr_1"));
        assertThatCode(() -> Access.requireMerchant("mer_1")).doesNotThrowAnyException();
        assertThatThrownBy(() -> Access.requireMerchant("mer_2")).isInstanceOf(Access.ForbiddenException.class);
        assertThatThrownBy(Access::requireAdmin).isInstanceOf(Access.ForbiddenException.class);
        assertThat(Access.scopeToMerchant(null)).isEqualTo("mer_1");
        assertThatThrownBy(() -> Access.scopeToMerchant("mer_2")).isInstanceOf(Access.ForbiddenException.class);
    }

    @Test
    void customerCannotReadMerchantDataOrOtherCustomers() {
        TenantContext.setTenantInfo(TenantInfo.forCustomer("ind_1", "usr_2"));
        assertThatCode(() -> Access.requireIndividual("ind_1")).doesNotThrowAnyException();
        assertThatThrownBy(() -> Access.requireIndividual("ind_2")).isInstanceOf(Access.ForbiddenException.class);
        assertThatThrownBy(() -> Access.requireMerchant("mer_1")).isInstanceOf(Access.ForbiddenException.class);
        assertThatThrownBy(() -> Access.scopeToMerchant(null)).isInstanceOf(Access.ForbiddenException.class);
    }

    @Test
    void adminCanActOnAnyone() {
        TenantContext.setTenantInfo(TenantInfo.forAdmin("usr_admin"));
        assertThatCode(() -> Access.requireMerchant("mer_9")).doesNotThrowAnyException();
        assertThatCode(() -> Access.requireIndividual("ind_9")).doesNotThrowAnyException();
        assertThat(Access.scopeToMerchant("mer_9")).isEqualTo("mer_9");
        assertThat(Access.scopeToMerchant(null)).isNull();
    }
}
