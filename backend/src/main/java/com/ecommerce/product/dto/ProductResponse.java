package com.ecommerce.product.dto;

import com.ecommerce.product.Product;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ProductResponse(Long id, String sku, String name, String description, String category, BigDecimal price,
                              boolean active, int stock, int minStock, boolean lowStock, LocalDateTime createdAt,
                              LocalDateTime updatedAt) {

    public static ProductResponse from(Product p) {
        int minStock = p.getInventory() == null ? 0 : p.getInventory().getMinStock();
        return new ProductResponse(p.getId(), p.getSku(), p.getName(), p.getDescription(), p.getCategory(),
                p.getPrice(), p.isActive(), p.getStock(), minStock, p.getStock() <= minStock, p.getCreatedAt(),
                p.getUpdatedAt());
    }
}
