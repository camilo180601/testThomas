package com.ecommerce.discount.dto;

import com.ecommerce.discount.DiscountSettings;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record DiscountSettingsResponse(Long id, LocalDateTime rangeStart, LocalDateTime rangeEnd,
                                       BigDecimal rangeDiscountPct, BigDecimal randomOrderDiscountPct,
                                       BigDecimal frequentCustomerDiscountPct, int frequentCustomerMinOrders,
                                       boolean enabled, LocalDateTime updatedAt, String updatedBy) {

    public static DiscountSettingsResponse from(DiscountSettings s) {
        return new DiscountSettingsResponse(s.getId(), s.getRangeStart(), s.getRangeEnd(), s.getRangeDiscountPct(),
                s.getRandomOrderDiscountPct(), s.getFrequentCustomerDiscountPct(), s.getFrequentCustomerMinOrders(),
                s.isEnabled(), s.getUpdatedAt(), s.getUpdatedBy());
    }
}
