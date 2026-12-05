package com.ecommerce.user.dto;

import com.ecommerce.user.Role;
import com.ecommerce.user.User;
import java.time.LocalDateTime;

public record UserResponse(Long id, String username, String email, String fullName, Role role, boolean active,
                           LocalDateTime createdAt) {

    public static UserResponse from(User u) {
        return new UserResponse(u.getId(), u.getUsername(), u.getEmail(), u.getFullName(), u.getRole(), u.isActive(),
                u.getCreatedAt());
    }
}
