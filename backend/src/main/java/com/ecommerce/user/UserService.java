package com.ecommerce.user;

import com.ecommerce.audit.Auditable;
import com.ecommerce.common.PageResponse;
import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.order.OrderRepository;
import com.ecommerce.security.RefreshTokenService;
import com.ecommerce.security.SecurityUtils;
import com.ecommerce.user.dto.RegisterRequest;
import com.ecommerce.user.dto.UserCreateRequest;
import com.ecommerce.user.dto.UserResponse;
import com.ecommerce.user.dto.UserUpdateRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class UserService {

    private static final String USER = "Usuario";

    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final PasswordEncoder passwordEncoder;
    private final RefreshTokenService refreshTokenService;

    @Transactional
    @Auditable(action = "REGISTER", entity = "USER")
    public UserResponse register(RegisterRequest req) {
        return UserResponse.from(createUser(req.username(), req.email(), req.password(), req.fullName(),
                Role.CUSTOMER, true));
    }

    @Transactional
    @Auditable(action = "CREATE", entity = "USER")
    public UserResponse create(UserCreateRequest req) {
        boolean active = req.active() == null || req.active();
        return UserResponse.from(createUser(req.username(), req.email(), req.password(), req.fullName(), req.role(), active));
    }

    @Transactional
    @Auditable(action = "UPDATE", entity = "USER")
    public UserResponse update(Long id, UserUpdateRequest req) {
        User user = getEntity(id);
        if (userRepository.existsByEmailIgnoreCaseAndIdNot(req.email(), id)) {
            throw new BusinessException("El correo ya está registrado", HttpStatus.CONFLICT);
        }
        boolean isSelf = user.getUsername().equalsIgnoreCase(SecurityUtils.currentUsername());
        if (isSelf && (!req.active() || req.role() != Role.ADMIN) && user.getRole() == Role.ADMIN) {
            throw new BusinessException("No puede desactivarse ni quitarse el rol de administrador a sí mismo");
        }
        user.setEmail(req.email().trim().toLowerCase());
        user.setFullName(req.fullName().trim());
        user.setRole(req.role());
        user.setActive(req.active());
        boolean passwordChanged = req.password() != null && !req.password().isBlank();
        if (passwordChanged) {
            user.setPassword(passwordEncoder.encode(req.password()));
        }
        if (passwordChanged || !user.isActive()) {
            refreshTokenService.revokeAll(id);
        }
        return UserResponse.from(user);
    }

    @Transactional
    @Auditable(action = "UPDATE_STATUS", entity = "USER")
    public UserResponse setActive(Long id, boolean active) {
        User user = getEntity(id);
        if (!active && user.getUsername().equalsIgnoreCase(SecurityUtils.currentUsername())) {
            throw new BusinessException("No puede desactivar su propio usuario");
        }
        user.setActive(active);
        if (!active) {
            refreshTokenService.revokeAll(id);
        }
        return UserResponse.from(user);
    }

    @Transactional
    @Auditable(action = "DELETE", entity = "USER")
    public void delete(Long id) {
        User user = getEntity(id);
        if (user.getUsername().equalsIgnoreCase(SecurityUtils.currentUsername())) {
            throw new BusinessException("No puede eliminar su propio usuario");
        }
        if (orderRepository.existsByCustomerId(id)) {
            throw new BusinessException("El usuario tiene órdenes registradas; desactívelo en lugar de eliminarlo",
                    HttpStatus.CONFLICT);
        }
        userRepository.delete(user);
    }

    @Transactional(readOnly = true)
    public PageResponse<UserResponse> search(String term, Role role, Pageable pageable) {
        String normalized = term == null || term.isBlank() ? null : term.trim();
        return PageResponse.of(userRepository.search(normalized, role, pageable).map(UserResponse::from));
    }

    @Transactional(readOnly = true)
    public UserResponse findById(Long id) {
        return UserResponse.from(getEntity(id));
    }

    @Transactional(readOnly = true)
    public UserResponse findByUsername(String username) {
        return UserResponse.from(getByUsername(username));
    }

    public User getByUsername(String username) {
        return userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ResourceNotFoundException(USER, username));
    }

    public User getEntity(Long id) {
        return userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException(USER, id));
    }

    private User createUser(String username, String email, String rawPassword, String fullName, Role role, boolean active) {
        if (userRepository.existsByUsernameIgnoreCase(username)) {
            throw new BusinessException("El nombre de usuario ya existe", HttpStatus.CONFLICT);
        }
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new BusinessException("El correo ya está registrado", HttpStatus.CONFLICT);
        }
        User user = new User();
        user.setUsername(username.trim().toLowerCase());
        user.setEmail(email.trim().toLowerCase());
        user.setPassword(passwordEncoder.encode(rawPassword));
        user.setFullName(fullName.trim());
        user.setRole(role);
        user.setActive(active);
        return userRepository.save(user);
    }
}
