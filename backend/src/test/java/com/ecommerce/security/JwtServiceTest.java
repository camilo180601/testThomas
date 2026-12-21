package com.ecommerce.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

    private static final String SECRET = "dGVzdC1zZWNyZXQtdGVzdC1zZWNyZXQtdGVzdC1zZWNyZXQtMTIzNDU2Nzg5MA==";
    private static final Instant NOW = Instant.parse("2025-05-15T12:00:00Z");

    private JwtService service(Instant at) {
        return new JwtService(new JwtProperties(SECRET, 60, 7), Clock.fixed(at, ZoneOffset.UTC));
    }

    @Test
    void generatesAndValidatesToken() {
        String token = service(NOW).generateToken("ana", "CUSTOMER");
        assertThat(service(NOW.plusSeconds(60)).extractValidUsername(token)).contains("ana");
    }

    @Test
    void rejectsExpiredToken() {
        String token = service(NOW).generateToken("ana", "CUSTOMER");
        assertThat(service(NOW.plus(Duration.ofMinutes(61))).extractValidUsername(token)).isEmpty();
    }

    @Test
    void rejectsTamperedToken() {
        String token = service(NOW).generateToken("ana", "CUSTOMER");
        String tampered = token.substring(0, token.length() - 3) + "abc";
        assertThat(service(NOW).extractValidUsername(tampered)).isEmpty();
        assertThat(service(NOW).extractValidUsername("basura")).isEmpty();
    }

    @Test
    void rejectsShortSecret() {
        assertThatThrownBy(() -> new JwtService(new JwtProperties("corto", 60, 7), Clock.systemUTC()))
                .isInstanceOf(IllegalStateException.class);
    }
}
