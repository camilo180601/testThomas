package com.ecommerce.report.dto;

import java.math.BigDecimal;

public record TopProductResponse(Long productId, String sku, String name, String category, Long unitsSold,
                                 BigDecimal revenue) {
}
