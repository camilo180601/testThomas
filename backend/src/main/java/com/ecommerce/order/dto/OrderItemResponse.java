package com.ecommerce.order.dto;

import com.ecommerce.order.OrderItem;
import java.math.BigDecimal;

public record OrderItemResponse(Long id, Long productId, String sku, String productName, int quantity,
                                BigDecimal unitPrice, BigDecimal lineTotal) {

    public static OrderItemResponse from(OrderItem i) {
        return new OrderItemResponse(i.getId(), i.getProduct().getId(), i.getProduct().getSku(),
                i.getProduct().getName(), i.getQuantity(), i.getUnitPrice(), i.getLineTotal());
    }
}
