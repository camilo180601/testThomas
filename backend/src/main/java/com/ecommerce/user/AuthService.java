package com.ecommerce.user;

import com.ecommerce.audit.AuditService;
import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.security.AuthCookies;
import com.ecommerce.security.JwtService;
import com.ecommerce.security.RefreshTokenService;
import com.ecommerce.user.dto.AuthResponse;
import com.ecommerce.user.dto.LoginRequest;
import com.ecommerce.user.dto.UserResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseCookie;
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
    private final RefreshTokenService refreshTokenService;
    private final AuthCookies authCookies;
    private final AuditService auditService;
    private final Clock clock;

    public record Session(AuthResponse body, List<ResponseCookie> cookies) {
    }

    @Transactional
    public Session login(LoginRequest req) {
        String username = req.username().trim().toLowerCase();
        try {
            authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(username, req.password()));
        } catch (AuthenticationException ex) {
            auditService.log(username, "LOGIN_FAILED", "USER", null, ex.getClass().getSimpleName(), false);
            throw ex;
        }
        User user = userService.getByUsername(username);
        auditService.log(user.getUsername(), "LOGIN", "USER", String.valueOf(user.getId()), null, true);
        return session(refreshTokenService.issue(user));
    }

    @Transactional(noRollbackFor = BusinessException.class)
    public Session refresh(String refreshToken) {
        return session(refreshTokenService.rotate(refreshToken));
    }

    /** Revoca la sesión en el servidor y devuelve las cookies vacías para que el navegador las elimine. */
    @Transactional
    public List<ResponseCookie> logout(String refreshToken) {
        refreshTokenService.revoke(refreshToken).ifPresent(user ->
                auditService.log(user.getUsername(), "LOGOUT", "USER", String.valueOf(user.getId()), null, true));
        return authCookies.clear();
    }

    private Session session(RefreshTokenService.Issued refresh) {
        User user = refresh.user();
        Instant now = clock.instant();
        Instant expiresAt = jwtService.expiresAt(now);
        String accessToken = jwtService.generateToken(user.getUsername(), user.getRole().name());
        return new Session(new AuthResponse(expiresAt, UserResponse.from(user)),
                authCookies.create(accessToken, Duration.between(now, expiresAt), refresh.value(), refresh.maxAge()));
    }
}
