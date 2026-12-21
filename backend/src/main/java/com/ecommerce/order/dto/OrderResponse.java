package com.ecommerce.order.dto;

import com.ecommerce.order.Order;
import com.ecommerce.order.OrderStatus;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

public record OrderResponse(Long id, Long customerId, String customerUsername, String customerName, OrderStatus status,
                            List<OrderStatus> nextStatuses,
                            boolean randomOrder, BigDecimal subtotal, BigDecimal discountPercentage,
                            BigDecimal discountAmount, BigDecimal total, List<String> appliedDiscounts,
                            LocalDateTime createdAt, String createdBy, List<OrderItemResponse> items) {

    public static OrderResponse from(Order o) {
        List<String> discounts = o.getDiscountDetails() == null || o.getDiscountDetails().isBlank()
                ? List.of() : Arrays.asList(o.getDiscountDetails().split("; "));
        return new OrderResponse(o.getId(), o.getCustomer().getId(), o.getCustomer().getUsername(),
                o.getCustomer().getFullName(), o.getStatus(), o.getStatus().next(), o.isRandomOrder(), o.getSubtotal(),
                o.getDiscountPercentage(), o.getDiscountAmount(), o.getTotal(), discounts, o.getCreatedAt(),
                o.getCreatedBy(), o.getItems().stream().map(OrderItemResponse::from).toList());
    }
}
