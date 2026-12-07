package com.collins.platform.accounts.auth;

import com.collins.platform.accounts.auth.AuthenticationService.LoginResult;
import com.collins.platform.accounts.auth.AuthenticationService.UserProfile;
import com.collins.platform.commons.api.ApiRequest;
import com.collins.platform.commons.api.ApiResponse;
import com.collins.platform.commons.exception.PlatformException;
import io.jsonwebtoken.JwtException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/auth")
public class AuthController {

    public record RegisterRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 8) String password,
            @NotBlank String name,
            @NotBlank String role, // ADMIN, MERCHANT, CUSTOMER
            @NotBlank String tenantId,
            String partyId // merchant id (MERCHANT) or individual id (CUSTOMER); null for ADMIN
    ) {
    }

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {
    }

    public record LoginResponse(
            String userId,
            String email,
            String name,
            String role,
            String tenantId,
            String partyId,
            String accessToken,
            String refreshToken,
            long expiresIn
    ) {
    }

    public record UserProfileResponse(
            String id,
            String email,
            String name,
            String role,
            String tenantId,
            String partyId
    ) {
    }

    private final AuthenticationService authService;
    private final JwtService jwtService;

    public AuthController(AuthenticationService authService, JwtService jwtService) {
        this.authService = authService;
        this.jwtService = jwtService;
    }

    static class UnauthorizedException extends PlatformException {
        UnauthorizedException(String message) {
            super("UNAUTHORIZED", message, 401);
        }
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<UserProfileResponse> register(@Valid @RequestBody ApiRequest<RegisterRequest> request) {
        RegisterRequest req = request.payload();
        UserProfile profile = authService.register(req.email(), req.password(), req.name(), req.role(), req.tenantId(), req.partyId());

        UserProfileResponse response = new UserProfileResponse(
                profile.id(), profile.email(), profile.name(), profile.role(), profile.tenantId(), profile.partyId()
        );

        return ApiResponse.ok(response);
    }

    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody ApiRequest<LoginRequest> request) {
        LoginRequest req = request.payload();
        LoginResult result = authService.login(req.email(), req.password());

        LoginResponse response = new LoginResponse(
                result.userId(),
                result.email(),
                result.name(),
                result.role(),
                result.tenantId(),
                result.partyId(),
                result.accessToken(),
                result.refreshToken(),
                result.expiresIn()
        );

        return ApiResponse.ok(response);
    }

    @GetMapping("/me")
    public ApiResponse<UserProfileResponse> getCurrentUser(
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            throw new UnauthorizedException("Missing bearer token");
        }
        String userId;
        try {
            userId = jwtService.verifyAccessToken(authorization.substring("Bearer ".length()));
        } catch (JwtException e) {
            throw new UnauthorizedException("Invalid or expired token");
        }
        UserProfile profile = authService.getProfile(userId);

        UserProfileResponse response = new UserProfileResponse(
                profile.id(), profile.email(), profile.name(), profile.role(), profile.tenantId(), profile.partyId()
        );

        return ApiResponse.ok(response);
    }
}
