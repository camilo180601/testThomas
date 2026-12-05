package com.ecommerce.user;

import com.ecommerce.audit.AuditService;
import com.ecommerce.security.JwtService;
import com.ecommerce.user.dto.AuthResponse;
import com.ecommerce.user.dto.LoginRequest;
import com.ecommerce.user.dto.UserResponse;
import java.time.Clock;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final UserService userService;
    private final JwtService jwtService;
    private final AuditService auditService;
    private final Clock clock;

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest req) {
        String username = req.username().trim().toLowerCase();
        try {
            authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(username, req.password()));
        } catch (AuthenticationException ex) {
            auditService.log(username, "LOGIN_FAILED", "USER", null, ex.getClass().getSimpleName(), false);
            throw ex;
        }
        User user = userService.getByUsername(username);
        auditService.log(user.getUsername(), "LOGIN", "USER", String.valueOf(user.getId()), null, true);
        Instant now = clock.instant();
        String token = jwtService.generateToken(user.getUsername(), user.getRole().name());
        return new AuthResponse(token, "Bearer", jwtService.expiresAt(now), UserResponse.from(user));
    }
}
