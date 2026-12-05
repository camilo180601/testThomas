package com.ecommerce.discount.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record DiscountSettingsRequest(
        @NotNull LocalDateTime rangeStart,
        @NotNull LocalDateTime rangeEnd,
        @NotNull @DecimalMin("0") @DecimalMax("100") BigDecimal rangeDiscountPct,
        @NotNull @DecimalMin("0") @DecimalMax("100") BigDecimal randomOrderDiscountPct,
        @NotNull @DecimalMin("0") @DecimalMax("100") BigDecimal frequentCustomerDiscountPct,
        @NotNull @Min(1) Integer frequentCustomerMinOrders,
        @NotNull Boolean enabled) {
}
