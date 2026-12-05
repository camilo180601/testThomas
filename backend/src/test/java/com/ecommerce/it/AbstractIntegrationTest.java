package com.ecommerce.it;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Base de las pruebas de integración: levanta la aplicación completa contra un PostgreSQL 18 real.
 * El contenedor es único para toda la ejecución (patrón singleton) y Flyway + DataInitializer
 * cargan el catálogo, los usuarios y las órdenes de demostración.
 */
@SpringBootTest
@AutoConfigureMockMvc
public abstract class AbstractIntegrationTest {

    protected static final String ADMIN = "admin";
    protected static final String ADMIN_PASSWORD = "Admin123*";
    protected static final String CUSTOMER_PASSWORD = "Cliente123*";

    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18-alpine");

    static {
        POSTGRES.start();
    }

    @Autowired
    protected MockMvc mvc;

    protected String login(String username, String password) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"%s\",\"password\":\"%s\"}".formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }

    protected String adminToken() throws Exception {
        return login(ADMIN, ADMIN_PASSWORD);
    }

    /** Registra un cliente nuevo con nombre único y devuelve su usuario. */
    protected String registerCustomer() throws Exception {
        String username = "it." + UUID.randomUUID().toString().substring(0, 8);
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","email":"%s@test.com","password":"%s","fullName":"Cliente IT"}
                                """.formatted(username, username, CUSTOMER_PASSWORD)))
                .andExpect(status().isCreated());
        return username;
    }

    /** Crea un producto activo con el stock indicado y devuelve su id. */
    protected Integer createProduct(String adminToken, String sku, String price, int stock) throws Exception {
        String body = mvc.perform(json(post("/api/products"), adminToken, """
                        {"sku":"%s","name":"Producto %s","description":"Prueba","category":"Pruebas",
                         "price":%s,"initialStock":%d,"minStock":2}
                        """.formatted(sku, sku, price, stock)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return read(body, "$.id");
    }

    protected static String uniqueSku() {
        return "IT-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
    }

    protected static MockHttpServletRequestBuilder auth(MockHttpServletRequestBuilder req, String token) {
        return req.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
    }

    protected static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder req, String token, String body) {
        return auth(req, token).contentType(MediaType.APPLICATION_JSON).content(body);
    }

    protected static <T> T read(String json, String path) {
        return JsonPath.read(json, path);
    }
}
