package com.ecommerce.it;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class AuthSecurityIT extends AbstractIntegrationTest {

    @Test
    @DisplayName("Login correcto deja los tokens en cookies HttpOnly y no los expone en el cuerpo")
    void loginReturnsToken() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"Admin123*\"}"))
                .andExpect(status().isOk())
                .andExpect(cookie().httpOnly("access_token", true))
                .andExpect(cookie().sameSite("access_token", "Strict"))
                .andExpect(cookie().path("access_token", "/api"))
                .andExpect(cookie().httpOnly("refresh_token", true))
                .andExpect(cookie().sameSite("refresh_token", "Strict"))
                .andExpect(cookie().path("refresh_token", "/api/auth"))
                .andExpect(jsonPath("$.token").doesNotExist())
                .andExpect(jsonPath("$.user.role").value("ADMIN"));
    }

    @Test
    @DisplayName("Credenciales inválidas responden 401 con mensaje en español")
    void badCredentials() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"incorrecta\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Usuario o contraseña incorrectos"));
    }

    @Test
    @DisplayName("Sin token o con token inválido el API responde 401")
    void requiresAuthentication() throws Exception {
        mvc.perform(get("/api/products")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Debe iniciar sesión"));
        mvc.perform(auth(get("/api/products"), "token.falso.123"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Un cliente no puede acceder a endpoints de administración")
    void customerForbiddenOnAdminEndpoints() throws Exception {
        String token = login("ana.gomez", CUSTOMER_PASSWORD);
        for (String url : new String[] {"/api/reports/summary", "/api/users", "/api/inventory", "/api/audit"}) {
            mvc.perform(auth(get(url), token)).andExpect(status().isForbidden());
        }
        mvc.perform(json(post("/api/products"), token, "{}")).andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Registro público crea un cliente que puede iniciar sesión")
    void registerAndLogin() throws Exception {
        String username = registerCustomer();
        String token = login(username, CUSTOMER_PASSWORD);
        mvc.perform(auth(get("/api/users/me"), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(username))
                .andExpect(jsonPath("$.role").value("CUSTOMER"));
    }

    @Test
    @DisplayName("Registro con usuario duplicado responde 409")
    void duplicatedUsername() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"email\":\"otro@x.com\",\"password\":\"Secreta123\",\"fullName\":\"X\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", containsString("ya existe")));
    }

    @Test
    @DisplayName("Validaciones de entrada devuelven los errores por campo")
    void validationErrors() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"x\",\"email\":\"malo\",\"password\":\"1\",\"fullName\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.username", notNullValue()))
                .andExpect(jsonPath("$.fieldErrors.email", notNullValue()))
                .andExpect(jsonPath("$.fieldErrors.password", notNullValue()))
                .andExpect(jsonPath("$.fieldErrors.fullName", notNullValue()));
    }

    @Test
    @DisplayName("Un usuario desactivado no puede iniciar sesión ni usar su token")
    void inactiveUserIsRejected() throws Exception {
        String username = registerCustomer();
        String customerToken = login(username, CUSTOMER_PASSWORD);
        String admin = adminToken();
        String users = mvc.perform(auth(get("/api/users").param("search", username), admin))
                .andReturn().getResponse().getContentAsString();
        Integer id = read(users, "$.content[0].id");

        mvc.perform(auth(patch("/api/users/" + id + "/status").param("active", "false"), admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"%s\",\"password\":\"%s\"}".formatted(username, CUSTOMER_PASSWORD)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("El usuario está inactivo"));
        mvc.perform(auth(get("/api/users/me"), customerToken)).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("El administrador no puede desactivarse a sí mismo")
    void adminCannotDeactivateHimself() throws Exception {
        String admin = adminToken();
        String me = mvc.perform(auth(get("/api/users/me"), admin)).andReturn().getResponse().getContentAsString();
        Integer id = read(me, "$.id");
        mvc.perform(auth(patch("/api/users/" + id + "/status").param("active", "false"), admin))
                .andExpect(status().isBadRequest());
    }
}
