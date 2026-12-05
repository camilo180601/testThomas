package com.ecommerce.inventory.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * IN suma unidades, OUT las resta y SET fija la cantidad exacta (conteo físico).
 */
public record StockAdjustmentRequest(
        @NotNull AdjustmentType type,
        @NotNull @Min(0) Integer quantity,
        @Min(0) Integer minStock,
        @NotBlank @Size(max = 255) String reason) {

    public enum AdjustmentType { IN, OUT, SET }
}
