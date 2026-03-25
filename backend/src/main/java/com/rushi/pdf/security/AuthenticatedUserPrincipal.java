package com.rushi.pdf.security;

import java.util.UUID;

public record AuthenticatedUserPrincipal(UUID userId, String email) {
}
