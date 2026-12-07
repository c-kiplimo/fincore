package com.collins.platform.accounts.auth;

import com.collins.platform.accounts.auth.AuthController.UserProfileResponse;
import com.collins.platform.commons.api.ApiRequest;
import com.collins.platform.commons.api.ApiResponse;
import com.collins.platform.commons.exception.BusinessRuleException;
import com.collins.platform.commons.exception.ConflictException;
import com.collins.platform.commons.exception.NotFoundException;
import com.collins.platform.commons.security.Access;
import com.collins.platform.commons.security.TenantInfo;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** The signed-in user's own account: name, email and password. */
@RestController
public class ProfileController {

    public record UpdateProfileRequest(@Size(min = 1, max = 120) String name, @Email String email) {
    }

    public record ChangePasswordRequest(@NotBlank String currentPassword, @NotBlank @Size(min = 12, max = 128) String newPassword) {
    }

    private final UserRepository users;
    private final PasswordEncoder passwords;

    public ProfileController(UserRepository users, PasswordEncoder passwords) {
        this.users = users;
        this.passwords = passwords;
    }

    @PatchMapping("/v1/profile")
    @Transactional
    public ApiResponse<UserProfileResponse> update(@Valid @RequestBody ApiRequest<UpdateProfileRequest> request) {
        UserRepository.User user = currentUser();
        String name = request.payload().name() != null ? request.payload().name().trim() : user.name();
        String email = request.payload().email() != null ? request.payload().email().trim().toLowerCase() : user.email();
        if (!email.equalsIgnoreCase(user.email()) && users.existsByEmail(email)) {
            throw new ConflictException("EMAIL_IN_USE", "Another account already uses this email");
        }
        users.updateProfile(user.id(), name, email);
        return ApiResponse.ok(new UserProfileResponse(user.id(), email, name, user.role(), user.tenantId(), user.partyId()));
    }

    @PostMapping("/v1/profile/password")
    @Transactional
    public ApiResponse<Void> changePassword(@Valid @RequestBody ApiRequest<ChangePasswordRequest> request) {
        UserRepository.User user = currentUser();
        if (!passwords.matches(request.payload().currentPassword(), user.passwordHash())) {
            throw new BusinessRuleException("INVALID_CREDENTIALS", "The current password is incorrect");
        }
        users.updatePassword(user.id(), passwords.encode(request.payload().newPassword()));
        return ApiResponse.ok(null);
    }

    private UserRepository.User currentUser() {
        TenantInfo caller = Access.caller()
                .orElseThrow(() -> new Access.ForbiddenException("A signed-in user is required"));
        if (caller.getUserId() == null || caller.getUserId().startsWith("apikey:")) {
            throw new Access.ForbiddenException("Only signed-in users can change their profile");
        }
        return users.findById(caller.getUserId()).orElseThrow(() -> new NotFoundException("User", caller.getUserId()));
    }
}
