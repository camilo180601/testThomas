package com.ecommerce.it;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ecommerce.security.AuthCookies;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.ResultActions;

class SessionIT extends AbstractIntegrationTest {

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    @DisplayName("Renovar entrega cookies nuevas que sirven para seguir operando")
    void refreshRotatesTokens() throws Exception {
        String username = registerCustomer();
        Cookie first = refreshCookie(loginSession(username, CUSTOMER_PASSWORD));

        MockHttpServletResponse renewed = refresh(first).andExpect(status().isOk())
                .andExpect(jsonPath("$.user.username").value(username))
                .andReturn().getResponse();

        assertThat(refreshCookie(renewed).getValue()).isNotEqualTo(first.getValue());
        mvc.perform(auth(get("/api/users/me"), renewed.getCookie(AuthCookies.ACCESS).getValue()))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Reutilizar un refresh token ya rotado revoca toda la sesión y queda auditado")
    void reuseRevokesTheWholeSession() throws Exception {
        String username = registerCustomer();
        Cookie stolen = refreshCookie(loginSession(username, CUSTOMER_PASSWORD));
        Cookie current = refreshCookie(refresh(stolen).andReturn().getResponse());
        jdbc.update("update refresh_tokens set rotated_at = rotated_at - interval '1 minute' where rotated_at is not null");

        refresh(stolen).andExpect(status().isUnauthorized());
        refresh(current).andExpect(status().isUnauthorized());

        mvc.perform(auth(get("/api/audit").param("username", username).param("action", "REFRESH_REUSED"), adminToken()))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    @DisplayName("Dos pestañas que renuevan casi a la vez no cierran la sesión")
    void nearSimultaneousRefreshIsTolerated() throws Exception {
        Cookie shared = refreshCookie(loginSession(registerCustomer(), CUSTOMER_PASSWORD));
        refresh(shared).andExpect(status().isOk());
        refresh(shared).andExpect(status().isOk());
    }

    @Test
    @DisplayName("Un refresh token vencido, inventado o ausente responde 401")
    void rejectsInvalidRefreshTokens() throws Exception {
        String username = registerCustomer();
        Cookie expired = refreshCookie(loginSession(username, CUSTOMER_PASSWORD));
        jdbc.update("update refresh_tokens set expires_at = created_at - interval '1 minute' "
                + "where user_id = (select id from users where username = ?)", username);

        refresh(expired).andExpect(status().isUnauthorized());
        refresh(new Cookie(AuthCookies.REFRESH, "inventado")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/refresh").with(csrf())).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Cerrar sesión borra las cookies y revoca el refresh token en el servidor")
    void logoutRevokesSession() throws Exception {
        Cookie token = refreshCookie(loginSession(registerCustomer(), CUSTOMER_PASSWORD));

        mvc.perform(post("/api/auth/logout").cookie(token).with(csrf()))
                .andExpect(status().isNoContent())
                .andExpect(cookie().maxAge(AuthCookies.ACCESS, 0))
                .andExpect(cookie().maxAge(AuthCookies.REFRESH, 0));

        refresh(token).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Desactivar un usuario revoca sus sesiones, incluso si luego se reactiva")
    void deactivationRevokesSessions() throws Exception {
        String username = registerCustomer();
        Cookie token = refreshCookie(loginSession(username, CUSTOMER_PASSWORD));
        Integer id = jdbc.queryForObject("select id from users where username = ?", Integer.class, username);
        String admin = adminToken();
        for (String active : new String[] {"false", "true"}) {
            mvc.perform(auth(patch("/api/users/" + id + "/status").param("active", active), admin))
                    .andExpect(status().isOk());
        }
        refresh(token).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("En la base solo se guarda el hash del refresh token")
    void storesOnlyTheHash() throws Exception {
        String value = refreshCookie(loginSession(registerCustomer(), CUSTOMER_PASSWORD)).getValue();
        assertThat(jdbc.queryForObject("select count(*) from refresh_tokens where token_hash = ?", Integer.class, value))
                .isZero();
    }

    @Test
    @DisplayName("Una escritura con cookies pero sin token CSRF es rechazada; con el token de la cookie se acepta")
    void requiresCsrfToken() throws Exception {
        MockHttpServletResponse session = loginSession(registerCustomer(), CUSTOMER_PASSWORD);
        Cookie access = session.getCookie(AuthCookies.ACCESS);
        Cookie xsrf = session.getCookie("XSRF-TOKEN");
        assertThat(xsrf.isHttpOnly()).isFalse();

        mvc.perform(post("/api/orders/random").cookie(access, xsrf))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Token CSRF ausente o inválido, intente de nuevo"));
        mvc.perform(post("/api/orders/random").cookie(access, xsrf).header("X-XSRF-TOKEN", xsrf.getValue()))
                .andExpect(status().isCreated());
    }

    @Test
    @DisplayName("El JWT ya no se acepta en la cabecera Authorization")
    void ignoresAuthorizationHeader() throws Exception {
        mvc.perform(get("/api/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken()))
                .andExpect(status().isUnauthorized());
    }

    private ResultActions refresh(Cookie token) throws Exception {
        return mvc.perform(post("/api/auth/refresh").cookie(token).with(csrf()));
    }

    private static Cookie refreshCookie(MockHttpServletResponse response) {
        return response.getCookie(AuthCookies.REFRESH);
    }
}
