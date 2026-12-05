package com.ecommerce.report.dto;

import java.math.BigDecimal;

public record TopCustomerResponse(Long customerId, String username, String fullName, String email, Long orderCount,
                                  BigDecimal totalSpent, boolean frequent) {

    /** Constructor usado por la consulta JPQL; la marca de cliente frecuente se calcula en el servicio. */
    public TopCustomerResponse(Long customerId, String username, String fullName, String email, Long orderCount,
                               BigDecimal totalSpent) {
        this(customerId, username, fullName, email, orderCount, totalSpent, false);
    }

    public TopCustomerResponse withFrequent(boolean value) {
        return new TopCustomerResponse(customerId, username, fullName, email, orderCount, totalSpent, value);
    }
}
