package com.lagiism.auth.service;

import com.lagiism.auth.dto.*;
import jakarta.servlet.http.HttpServletRequest;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

public interface AuthService {
    AuthTokenResponse register(RegisterRequest request);
    AuthTokenResponse login(LoginRequest request, HttpServletRequest httpRequest);
    AuthTokenResponse loginWithGoogle(GoogleLoginRequest request);
    AuthTokenResponse refresh(RefreshTokenRequest request);
    AuthUserDto getCurrentUser(String email);
    void logout(HttpServletRequest httpRequest, LogoutRequest logoutRequest, String actorEmail);
    void changePassword(String email, ChangePasswordRequest request, HttpServletRequest httpRequest);
    void requestPasswordResetOtp(ForgotPasswordRequest request);
    void resetPassword(ResetPasswordRequest request);

    static String sha256Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}