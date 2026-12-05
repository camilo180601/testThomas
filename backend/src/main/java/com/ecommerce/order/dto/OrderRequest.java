package com.ecommerce.order.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

/** customerId solo lo puede indicar un administrador para registrar la orden a nombre de un cliente. */
public record OrderRequest(Long customerId,
                           @NotEmpty(message = "La orden debe tener al menos un producto") List<@Valid OrderItemRequest> items) {
}
