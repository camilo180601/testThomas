package com.ecommerce.discount.dto;

import java.math.BigDecimal;
import java.util.List;

public record DiscountResult(BigDecimal percentage, BigDecimal amount, List<String> appliedDiscounts) {

    public static DiscountResult none() {
        return new DiscountResult(BigDecimal.ZERO, BigDecimal.ZERO.setScale(2), List.of());
    }
}
