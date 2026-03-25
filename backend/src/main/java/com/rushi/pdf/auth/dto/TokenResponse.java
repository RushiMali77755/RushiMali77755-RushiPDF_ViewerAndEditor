package com.rushi.pdf.auth.dto;

public record TokenResponse(
        String accessToken,
        String tokenType,
        long expiresInSeconds,
        AuthenticatedUserResponse user
) {
}
