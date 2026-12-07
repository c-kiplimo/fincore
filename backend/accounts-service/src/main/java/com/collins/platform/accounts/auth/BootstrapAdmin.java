package com.collins.platform.accounts.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * Creates the first platform administrator from {@code BOOTSTRAP_ADMIN_EMAIL} / {@code BOOTSTRAP_ADMIN_PASSWORD}
 * when no administrator exists yet. Registration is otherwise admin-only, so this is how a new environment starts.
 */
@Component
public class BootstrapAdmin implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(BootstrapAdmin.class);

    private final AuthenticationService auth;
    private final UserRepository users;
    private final String email;
    private final String password;
    private final String tenantId;

    public BootstrapAdmin(AuthenticationService auth, UserRepository users,
                          @Value("${platform.bootstrap-admin.email:}") String email,
                          @Value("${platform.bootstrap-admin.password:}") String password,
                          @Value("${platform.bootstrap-admin.tenant-id:KE}") String tenantId) {
        this.auth = auth;
        this.users = users;
        this.email = email;
        this.password = password;
        this.tenantId = tenantId;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (email.isBlank() || password.isBlank() || users.existsByRole("ADMIN")) {
            return;
        }
        auth.register(email, password, "Platform Administrator", "ADMIN", tenantId, null);
        log.info("Bootstrapped first platform administrator {}", email);
    }
}
