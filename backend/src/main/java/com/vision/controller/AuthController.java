package com.vision.controller;

import com.vision.dto.LoginRequest;
import com.vision.dto.LoginResponse;
import com.vision.dto.ChangePasswordRequest;
import com.vision.service.AuthService;
import com.vision.service.LoginAttemptGuard;
import com.vision.util.ApiResponse;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import com.vision.config.AuthSessionInterceptor;
import com.vision.dto.AuthenticatedUserDto;
import com.vision.dto.MyProfileDto;
import com.vision.dto.UpdateContactRequest;
import com.vision.dto.SignupRequest;
import com.vision.dto.UserAccountDto;
import com.vision.dto.SignupAvailabilityDto;
import com.vision.dto.SignupAdminContactDto;
import org.springframework.web.bind.annotation.RequestParam;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final LoginAttemptGuard loginAttemptGuard;

    @org.springframework.beans.factory.annotation.Autowired
    public AuthController(AuthService authService, LoginAttemptGuard loginAttemptGuard) {
        this.authService = authService;
        this.loginAttemptGuard = loginAttemptGuard;
    }

    public AuthController(AuthService authService) {
        this(authService, new LoginAttemptGuard());
    }

    @PostMapping("/login")
    public ApiResponse<LoginResponse> authenticate(@Valid @RequestBody LoginRequest request) {
        loginAttemptGuard.assertAllowed(request.username());
        return ApiResponse.success(authService.authenticate(request));
    }

    @PostMapping("/signup")
    public ApiResponse<UserAccountDto> signup(@RequestBody SignupRequest request) {
        return ApiResponse.success(authService.signup(request));
    }

    @GetMapping("/signup/check")
    public ApiResponse<SignupAvailabilityDto> checkSignupAvailability(
            @RequestParam(required = false) String username,
            @RequestParam(required = false) String email
    ) {
        return ApiResponse.success(authService.checkSignupAvailability(username, email));
    }

    @GetMapping("/signup/contact")
    public ApiResponse<SignupAdminContactDto> getSignupAdminContact(
            @RequestParam(required = false) String department
    ) {
        return ApiResponse.success(authService.getSignupAdminContact(department));
    }

    @PostMapping("/signup/reapply")
    public ApiResponse<UserAccountDto> reapply(@RequestBody SignupRequest request) {
        return ApiResponse.success(authService.reapply(request));
    }

    @GetMapping("/session")
    public ApiResponse<AuthenticatedUserDto> session(
            @RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto user
    ) {
        return ApiResponse.success(user);
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout(HttpServletRequest request) {
        authService.logout(extractBearerToken(request.getHeader("Authorization")));
        return ApiResponse.success(null);
    }

    @GetMapping("/profile")
    public ApiResponse<MyProfileDto> profile(
            @RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto user
    ) {
        return ApiResponse.success(authService.getMyProfile(user.username()));
    }

    @PutMapping("/profile")
    public ApiResponse<MyProfileDto> updateProfile(
            @RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto user,
            @RequestBody UpdateContactRequest request
    ) {
        return ApiResponse.success(authService.updateContact(user.username(), request));
    }

    @PostMapping("/password")
    public ApiResponse<Void> changePassword(
            @RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto user,
            @RequestBody ChangePasswordRequest request
    ) {
        authService.changePassword(user.username(), request);
        return ApiResponse.success(null);
    }

    private String extractBearerToken(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) return null;
        return authorization.substring("Bearer ".length()).trim();
    }
}
