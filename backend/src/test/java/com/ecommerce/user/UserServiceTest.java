package com.ecommerce.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ecommerce.TestSecurity;
import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.order.OrderRepository;
import com.ecommerce.security.RefreshTokenService;
import com.ecommerce.user.dto.RegisterRequest;
import com.ecommerce.user.dto.UserResponse;
import com.ecommerce.user.dto.UserUpdateRequest;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private OrderRepository orderRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private RefreshTokenService refreshTokenService;
    @InjectMocks
    private UserService service;

    @AfterEach
    void tearDown() {
        TestSecurity.clear();
    }

    @Test
    void registerCreatesActiveCustomerWithEncodedPassword() {
        when(passwordEncoder.encode("Secreta123")).thenReturn("hash");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponse res = service.register(new RegisterRequest("Nuevo.User", "NUEVO@correo.com", "Secreta123", "Nuevo"));

        assertThat(res.username()).isEqualTo("nuevo.user");
        assertThat(res.email()).isEqualTo("nuevo@correo.com");
        assertThat(res.role()).isEqualTo(Role.CUSTOMER);
        assertThat(res.active()).isTrue();
        verify(userRepository).save(org.mockito.ArgumentMatchers.argThat(u -> "hash".equals(u.getPassword())));
    }

    @Test
    void registerRejectsDuplicatedUsername() {
        when(userRepository.existsByUsernameIgnoreCase("ana")).thenReturn(true);
        assertThatThrownBy(() -> service.register(new RegisterRequest("ana", "a@b.com", "Secreta123", "Ana")))
                .isInstanceOf(BusinessException.class).hasMessageContaining("usuario ya existe");
        verify(userRepository, never()).save(any());
    }

    @Test
    void registerRejectsDuplicatedEmail() {
        when(userRepository.existsByEmailIgnoreCase("a@b.com")).thenReturn(true);
        assertThatThrownBy(() -> service.register(new RegisterRequest("ana", "a@b.com", "Secreta123", "Ana")))
                .isInstanceOf(BusinessException.class).hasMessageContaining("correo");
    }

    @Test
    void adminCannotDeleteHimself() {
        TestSecurity.loginAs("admin", "ADMIN");
        when(userRepository.findById(1L)).thenReturn(Optional.of(user(1L, "admin", Role.ADMIN)));
        assertThatThrownBy(() -> service.delete(1L)).isInstanceOf(BusinessException.class);
    }

    @Test
    void cannotDeleteUserWithOrders() {
        TestSecurity.loginAs("admin", "ADMIN");
        when(userRepository.findById(2L)).thenReturn(Optional.of(user(2L, "ana", Role.CUSTOMER)));
        when(orderRepository.existsByCustomerId(2L)).thenReturn(true);
        assertThatThrownBy(() -> service.delete(2L)).isInstanceOf(BusinessException.class);
        verify(userRepository, never()).delete(any());
    }

    @Test
    void adminCannotRemoveOwnAdminRole() {
        TestSecurity.loginAs("admin", "ADMIN");
        when(userRepository.findById(1L)).thenReturn(Optional.of(user(1L, "admin", Role.ADMIN)));
        var req = new UserUpdateRequest("admin@x.com", "Admin", Role.CUSTOMER, true, null);
        assertThatThrownBy(() -> service.update(1L, req)).isInstanceOf(BusinessException.class);
    }

    @Test
    void updateKeepsPasswordWhenBlank() {
        TestSecurity.loginAs("admin", "ADMIN");
        User ana = user(2L, "ana", Role.CUSTOMER);
        ana.setPassword("old-hash");
        when(userRepository.findById(2L)).thenReturn(Optional.of(ana));

        UserResponse res = service.update(2L, new UserUpdateRequest("ana@x.com", "Ana G", Role.ADMIN, false, ""));

        assertThat(res.role()).isEqualTo(Role.ADMIN);
        assertThat(res.active()).isFalse();
        assertThat(ana.getPassword()).isEqualTo("old-hash");
        verify(passwordEncoder, never()).encode(any());
        verify(refreshTokenService).revokeAll(2L);
    }

    private static User user(Long id, String username, Role role) {
        User u = new User();
        u.setId(id);
        u.setUsername(username);
        u.setRole(role);
        u.setActive(true);
        return u;
    }
}
