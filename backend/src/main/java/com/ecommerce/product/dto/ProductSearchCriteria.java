package com.ecommerce.product.dto;

import java.math.BigDecimal;

/** q: texto libre sobre nombre, SKU, categoría y descripción; el resto son filtros exactos o por rango. */
public record ProductSearchCriteria(String q, String name, String sku, String category, BigDecimal minPrice,
                                    BigDecimal maxPrice, Boolean active, Boolean inStock) {
}
