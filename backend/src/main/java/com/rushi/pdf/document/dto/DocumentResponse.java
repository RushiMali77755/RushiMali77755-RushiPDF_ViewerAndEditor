package com.rushi.pdf.document.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record DocumentResponse(
        UUID id,
        String fileUrl,
        String fileName,
        String editingStateJson,
        Integer lastPage,
        BigDecimal zoomLevel,
        Instant updatedAt
) {
}
