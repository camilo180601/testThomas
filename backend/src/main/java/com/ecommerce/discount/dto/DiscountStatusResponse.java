package com.ecommerce.discount.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Estado de la promoción para el usuario actual: qué porcentaje obtendría con una orden normal o aleatoria. */
public record DiscountStatusResponse(boolean promotionActive, LocalDateTime rangeStart, LocalDateTime rangeEnd,
                                     boolean frequentCustomer, long customerOrders, int frequentCustomerMinOrders,
                                     BigDecimal normalOrderPct, BigDecimal randomOrderPct) {
}
