package com.ecommerce.security;

import java.time.Duration;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/** Cookies de sesión: HttpOnly (JavaScript no puede leerlas) y SameSite=Strict (no viajan desde otros sitios). */
@Component
public class AuthCookies {

    public static final String ACCESS = "access_token";
    public static final String REFRESH = "refresh_token";

    private static final String ACCESS_PATH = "/api";
    private static final String REFRESH_PATH = "/api/auth";

    private final boolean secure;

    public AuthCookies(@Value("${app.cookies.secure}") boolean secure) {
        this.secure = secure;
    }

    public List<ResponseCookie> create(String accessToken, Duration accessMaxAge, String refreshToken,
                                       Duration refreshMaxAge) {
        return List.of(cookie(ACCESS, accessToken, ACCESS_PATH, accessMaxAge),
                cookie(REFRESH, refreshToken, REFRESH_PATH, refreshMaxAge));
    }

    /** Las mismas cookies vacías y vencidas, para que el navegador las elimine. */
    public List<ResponseCookie> clear() {
        return create("", Duration.ZERO, "", Duration.ZERO);
    }

    private ResponseCookie cookie(String name, String value, String path, Duration maxAge) {
        return ResponseCookie.from(name, value).httpOnly(true).secure(secure).sameSite("Strict")
                .path(path).maxAge(maxAge).build();
    }
}
