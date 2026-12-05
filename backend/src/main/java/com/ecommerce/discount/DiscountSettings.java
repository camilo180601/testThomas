package com.ecommerce.discount;

import com.ecommerce.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Parámetros de la promoción: rango de fechas y porcentajes de cada tipo de descuento. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "discount_settings")
public class DiscountSettings extends BaseEntity {

    @Column(name = "range_start", nullable = false)
    private LocalDateTime rangeStart;

    @Column(name = "range_end", nullable = false)
    private LocalDateTime rangeEnd;

    @Column(name = "range_discount_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal rangeDiscountPct;

    @Column(name = "random_order_discount_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal randomOrderDiscountPct;

    @Column(name = "frequent_customer_discount_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal frequentCustomerDiscountPct;

    @Column(name = "frequent_customer_min_orders", nullable = false)
    private int frequentCustomerMinOrders;

    @Column(nullable = false)
    private boolean enabled;

    /** El rango es inclusivo en ambos extremos. */
    public boolean isWithinRange(LocalDateTime moment) {
        return enabled && !moment.isBefore(rangeStart) && !moment.isAfter(rangeEnd);
    }
}
