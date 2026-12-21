package com.ecommerce.user.dto;

import java.time.Instant;

/** Los tokens no van en el cuerpo: viajan solo en cookies HttpOnly. */
public record AuthResponse(Instant expiresAt, UserResponse user) {
}
