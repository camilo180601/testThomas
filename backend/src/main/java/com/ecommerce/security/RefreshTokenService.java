package com.ecommerce.security;

import com.ecommerce.audit.AuditService;
import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.user.User;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Refresh tokens opacos de un solo uso. Al renovar se entrega uno nuevo y el anterior queda rotado; si un token
 * ya rotado vuelve a aparecer se asume que fue robado y se revoca toda la sesión (familia).
 */
@Service
@RequiredArgsConstructor
public class RefreshTokenService {

    /** Tolerancia para renovaciones casi simultáneas (dos pestañas) o una respuesta que no llegó al navegador. */
    static final Duration REUSE_GRACE = Duration.ofSeconds(10);

    private static final int TOKEN_BYTES = 32;

    private final RefreshTokenRepository repository;
    private final AuditService auditService;
    private final JwtProperties properties;
    private final Clock clock;
    private final SecureRandom secureRandom = new SecureRandom();

    /** Token recién emitido: {@code value} solo existe aquí y en la cookie del navegador. */
    public record Issued(String value, User user, Duration maxAge) {
    }

    @Transactional
    public Issued issue(User user) {
        LocalDateTime now = LocalDateTime.now(clock);
        repository.deleteExpired(user.getId(), now);
        return save(user, UUID.randomUUID(), now, now.plusDays(properties.refreshExpirationDays()));
    }

    /** No revierte la transacción al rechazar el token: la revocación de la familia debe persistir. */
    @Transactional(noRollbackFor = BusinessException.class)
    public Issued rotate(String value) {
        LocalDateTime now = LocalDateTime.now(clock);
        RefreshToken current = find(value).orElseThrow(RefreshTokenService::sessionExpired);
        User user = current.getUser();
        if (current.getRevokedAt() != null || !current.getExpiresAt().isAfter(now) || !user.isActive()) {
            throw sessionExpired();
        }
        if (current.getRotatedAt() == null) {
            current.setRotatedAt(now);
        } else if (current.getRotatedAt().plus(REUSE_GRACE).isBefore(now)) {
            repository.revokeFamily(current.getFamilyId(), now);
            auditService.log(user.getUsername(), "REFRESH_REUSED", "USER", String.valueOf(user.getId()),
                    "Refresh token reutilizado: sesión revocada", false);
            throw sessionExpired();
        }
        // Hereda el vencimiento: la sesión completa dura como máximo refreshExpirationDays desde el login
        return save(user, current.getFamilyId(), now, current.getExpiresAt());
    }

    /** Cierra la sesión a la que pertenece el token y devuelve su usuario, si existe. */
    @Transactional
    public Optional<User> revoke(String value) {
        return find(value).map(token -> {
            repository.revokeFamily(token.getFamilyId(), LocalDateTime.now(clock));
            return token.getUser();
        });
    }

    @Transactional
    public void revokeAll(Long userId) {
        repository.revokeByUser(userId, LocalDateTime.now(clock));
    }

    private Optional<RefreshToken> find(String value) {
        return value == null || value.isBlank() ? Optional.empty() : repository.findByHashForUpdate(hash(value));
    }

    private Issued save(User user, UUID familyId, LocalDateTime now, LocalDateTime expiresAt) {
        byte[] bytes = new byte[TOKEN_BYTES];
        secureRandom.nextBytes(bytes);
        String value = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        RefreshToken token = new RefreshToken();
        token.setUser(user);
        token.setFamilyId(familyId);
        token.setTokenHash(hash(value));
        token.setCreatedAt(now);
        token.setExpiresAt(expiresAt);
        repository.save(token);
        return new Issued(value, user, Duration.between(now, expiresAt));
    }

    /** SHA-256 basta (sin sal ni BCrypt) porque el token ya es un valor aleatorio de 256 bits. */
    static String hash(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private static BusinessException sessionExpired() {
        return new BusinessException("La sesión expiró, inicie sesión nuevamente", HttpStatus.UNAUTHORIZED);
    }
}
