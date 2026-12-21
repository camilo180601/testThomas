package com.ecommerce.user;

import com.ecommerce.security.AuthCookies;
import com.ecommerce.user.dto.AuthResponse;
import com.ecommerce.user.dto.LoginRequest;
import com.ecommerce.user.dto.RegisterRequest;
import com.ecommerce.user.dto.UserResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Autenticación")
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final UserService userService;

    @PostMapping("/login")
    @Operation(summary = "Inicia sesión: deja el JWT y el refresh token en cookies HttpOnly")
    public AuthResponse login(@Valid @RequestBody LoginRequest request, HttpServletResponse response) {
        return open(authService.login(request), response);
    }

    @PostMapping("/refresh")
    @Operation(summary = "Renueva la sesión con el refresh token (de un solo uso)")
    public AuthResponse refresh(
            @Parameter(hidden = true) @CookieValue(name = AuthCookies.REFRESH, required = false) String refreshToken,
            HttpServletResponse response) {
        return open(authService.refresh(refreshToken), response);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Revoca la sesión y elimina las cookies")
    public void logout(
            @Parameter(hidden = true) @CookieValue(name = AuthCookies.REFRESH, required = false) String refreshToken,
            HttpServletResponse response) {
        addCookies(authService.logout(refreshToken), response);
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse register(@Valid @RequestBody RegisterRequest request) {
        return userService.register(request);
    }

    private static AuthResponse open(AuthService.Session session, HttpServletResponse response) {
        addCookies(session.cookies(), response);
        return session.body();
    }

    /** addHeader y no ResponseEntity: este último reemplazaría la cookie XSRF-TOKEN que ya puso Spring Security. */
    private static void addCookies(List<ResponseCookie> cookies, HttpServletResponse response) {
        cookies.forEach(cookie -> response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString()));
    }
}
