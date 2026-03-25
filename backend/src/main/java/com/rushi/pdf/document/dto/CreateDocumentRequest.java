package com.rushi.pdf.document.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateDocumentRequest(
        @NotBlank @Size(max = 2048) String fileUrl,
        @Size(max = 255) String fileName
) {
}
