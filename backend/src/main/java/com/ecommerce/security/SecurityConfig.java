package com.ecommerce.security;

import com.ecommerce.common.exception.ErrorResponse;
import tools.jackson.databind.ObjectMapper;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableMethodSecurity
@EnableConfigurationProperties(JwtProperties.class)
@RequiredArgsConstructor
public class SecurityConfig {

    private static final String ADMIN = "ADMIN";

    private static final String[] PUBLIC_PATHS = {
        "/api/auth/**", "/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html", "/actuator/health/**"
    };

    private final JwtAuthenticationFilter jwtFilter;
    private final ObjectMapper objectMapper;

    @Value("${app.cors.allowed-origins}")
    private List<String> allowedOrigins;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        // La sesión viaja en cookies, así que se exige el token CSRF: la cookie XSRF-TOKEN sí es legible por
        // Angular, que la devuelve en la cabecera X-XSRF-TOKEN. Login y registro no dependen de una sesión.
        http.csrf(csrf -> csrf.spa().ignoringRequestMatchers("/api/auth/login", "/api/auth/register"))
                .cors(c -> c.configurationSource(corsConfigurationSource()))
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(PUBLIC_PATHS).permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        // Autorización por ruta: se evalúa antes de la validación del cuerpo, así un cliente
                        // recibe 403 y no detalles de validación. @PreAuthorize se mantiene como segunda capa.
                        .requestMatchers("/api/users/me").authenticated()
                        .requestMatchers("/api/users/**", "/api/inventory/**", "/api/reports/**", "/api/audit/**",
                                "/api/discounts/settings").hasRole(ADMIN)
                        .requestMatchers(HttpMethod.POST, "/api/products/**").hasRole(ADMIN)
                        .requestMatchers(HttpMethod.PUT, "/api/products/**").hasRole(ADMIN)
                        .requestMatchers(HttpMethod.PATCH, "/api/products/**", "/api/orders/*/status").hasRole(ADMIN)
                        .requestMatchers(HttpMethod.DELETE, "/api/products/**", "/api/orders/**").hasRole(ADMIN)
                        .anyRequest().authenticated())
                .exceptionHandling(e -> e
                        .authenticationEntryPoint((req, res, ex) -> writeError(res, 401, "Unauthorized",
                                "Debe iniciar sesión", req.getRequestURI()))
                        .accessDeniedHandler((req, res, ex) -> writeError(res, 403, "Forbidden",
                                ex instanceof CsrfException ? "Token CSRF ausente o inválido, intente de nuevo"
                                        : "No tiene permisos para realizar esta acción", req.getRequestURI())))
                .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Content-Type", "X-XSRF-TOKEN"));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        return source;
    }

    private void writeError(jakarta.servlet.http.HttpServletResponse res, int status, String error, String msg,
                            String path) throws java.io.IOException {
        res.setStatus(status);
        res.setContentType(MediaType.APPLICATION_JSON_VALUE);
        res.setCharacterEncoding("UTF-8");
        objectMapper.writeValue(res.getOutputStream(), ErrorResponse.of(status, error, msg, path));
    }
}
