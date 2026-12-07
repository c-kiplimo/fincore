package com.collins.platform.commons.security;

import com.collins.platform.commons.exception.PlatformException;

import java.util.Objects;
import java.util.Optional;

/**
 * Ownership checks for the caller in {@link TenantContext}.
 *
 * <p>External requests always carry a user token (the gateway rejects anything else), so the
 * {@link com.collins.platform.commons.filter.TenantFilter} sets a tenant for them. Calls between
 * services carry no user token and have no tenant: they are trusted internal calls. Services must
 * therefore only be reachable through the gateway or from inside the cluster network.
 */
public final class Access {

    private Access() {
    }

    public static final class ForbiddenException extends PlatformException {
        public ForbiddenException(String message) {
            super("FORBIDDEN", message, 403);
        }
    }

    /** The external caller, or empty for an internal service-to-service call. */
    public static Optional<TenantInfo> caller() {
        return Optional.ofNullable(TenantContext.getTenantInfo());
    }

    public static boolean isInternal() {
        return caller().isEmpty();
    }

    /** Back-office operations: platform administrators and internal calls only. */
    public static void requireAdmin() {
        caller().ifPresent(t -> {
            if (!t.isAdmin()) {
                throw new ForbiddenException("This operation is restricted to platform administrators");
            }
        });
    }

    /** The caller must be that merchant (or an administrator). */
    public static void requireMerchant(String merchantId) {
        caller().ifPresent(t -> {
            if (t.isAdmin()) {
                return;
            }
            if (!t.isMerchant() || !Objects.equals(t.getMerchantId(), merchantId)) {
                throw new ForbiddenException("You do not have access to this merchant's data");
            }
        });
    }

    /** The caller must be that customer (or an administrator). */
    public static void requireIndividual(String individualId) {
        caller().ifPresent(t -> {
            if (t.isAdmin()) {
                return;
            }
            if (!t.isCustomer() || !Objects.equals(t.getIndividualId(), individualId)) {
                throw new ForbiddenException("You do not have access to this customer's data");
            }
        });
    }

    /**
     * Resolves the merchant a listing is scoped to: a merchant always sees only their own data,
     * administrators and internal callers see what they asked for (possibly everything), customers are refused.
     */
    public static String scopeToMerchant(String requestedMerchantId) {
        TenantInfo t = TenantContext.getTenantInfo();
        if (t == null || t.isAdmin()) {
            return requestedMerchantId;
        }
        if (t.isMerchant()) {
            if (requestedMerchantId != null && !requestedMerchantId.equals(t.getMerchantId())) {
                throw new ForbiddenException("You do not have access to this merchant's data");
            }
            return t.getMerchantId();
        }
        throw new ForbiddenException("Only merchants and administrators can list this data");
    }
}
