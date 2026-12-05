package com.ecommerce.inventory.dto;

import com.ecommerce.inventory.Inventory;
import java.time.LocalDateTime;

public record InventoryResponse(Long id, Long productId, String sku, String productName, boolean productActive,
                                int quantity, int minStock, boolean lowStock, LocalDateTime updatedAt, String updatedBy) {

    public static InventoryResponse from(Inventory i) {
        return new InventoryResponse(i.getId(), i.getProduct().getId(), i.getProduct().getSku(),
                i.getProduct().getName(), i.getProduct().isActive(), i.getQuantity(), i.getMinStock(), i.isLowStock(),
                i.getUpdatedAt(), i.getUpdatedBy());
    }
}
