package com.rushi.pdf.security.jwt;

import java.util.UUID;

public record JwtUserClaims(UUID userId, String email) {
}
