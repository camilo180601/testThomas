package com.ecommerce.report.dto;

import java.math.BigDecimal;

public record DashboardSummary(long totalProducts, long activeProducts, long lowStockProducts, long totalOrders,
                               BigDecimal totalRevenue, long totalUsers) {
}
