package com.ecommerce.order;

import java.util.List;
import lombok.Getter;
import lombok.RequiredArgsConstructor;

/** Ciclo de vida de la orden. Solo se cancela antes del envío, porque cancelar devuelve las existencias. */
@Getter
@RequiredArgsConstructor
public enum OrderStatus {
    PENDING("Pendiente"),
    PAID("Pagada"),
    SHIPPED("Enviada"),
    DELIVERED("Entregada"),
    CANCELLED("Cancelada");

    private final String label;

    /** Estados a los que puede pasar la orden desde el actual; vacío si es final. */
    public List<OrderStatus> next() {
        return switch (this) {
            case PENDING -> List.of(PAID, CANCELLED);
            case PAID -> List.of(SHIPPED, CANCELLED);
            case SHIPPED -> List.of(DELIVERED);
            case DELIVERED, CANCELLED -> List.of();
        };
    }
}
