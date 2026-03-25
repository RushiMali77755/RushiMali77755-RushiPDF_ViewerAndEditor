package com.rushi.pdf.document.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record SaveDocumentStateRequest(
        @NotBlank String editingStateJson,
        @NotNull @Min(1) Integer lastPage,
        @NotNull @DecimalMin("0.25") @DecimalMax("4.00") BigDecimal zoomLevel
) {
}
