package com.rushi.pdf.auth.dto;

import java.util.UUID;

public record AuthenticatedUserResponse(
        UUID id,
        String email,
        String fullName
) {
}
