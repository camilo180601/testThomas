package com.ecommerce.it;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class ReportAuditIT extends AbstractIntegrationTest {

    private String admin;

    @BeforeEach
    void setUp() throws Exception {
        admin = adminToken();
    }

    @Test
    @DisplayName("Top 5 más vendidos: máximo 5, ordenado por unidades y sin órdenes canceladas")
    void topSellingProducts() throws Exception {
        String sku = uniqueSku();
        Integer product = createProduct(admin, sku, "10.00", 500);
        String customer = login(registerCustomer(), CUSTOMER_PASSWORD);
        String order = mvc.perform(json(post("/api/orders"), customer,
                        "{\"items\":[{\"productId\":%d,\"quantity\":400}]}".formatted(product)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();

        String top = mvc.perform(auth(get("/api/reports/top-products"), admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", lessThanOrEqualTo(5)))
                .andExpect(jsonPath("$[0].sku").value(sku))
                .andExpect(jsonPath("$[0].unitsSold").value(400))
                .andReturn().getResponse().getContentAsString();
        List<Integer> units = read(top, "$[*].unitsSold");
        assertThat(units).isSortedAccordingTo((a, b) -> Integer.compare(b, a));

        mvc.perform(auth(patch("/api/orders/" + read(order, "$.id") + "/cancel"), customer)).andExpect(status().isOk());
        mvc.perform(auth(get("/api/reports/top-products"), admin))
                .andExpect(jsonPath("$[*].sku", not(hasItem(sku))));
    }

    @Test
    @DisplayName("Top 5 clientes frecuentes: ordenado por número de órdenes y marcando a los frecuentes")
    void topCustomers() throws Exception {
        String body = mvc.perform(auth(get("/api/reports/top-customers"), admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", lessThanOrEqualTo(5)))
                .andReturn().getResponse().getContentAsString();
        List<Integer> counts = read(body, "$[*].orderCount");
        assertThat(counts).isNotEmpty().isSortedAccordingTo((a, b) -> Integer.compare(b, a));
        List<String> frequentUsers = read(body, "$[?(@.frequent == true)].username");
        List<Integer> frequentCounts = read(body, "$[?(@.frequent == true)].orderCount");
        assertThat(frequentUsers).isNotEmpty();
        assertThat(frequentCounts).allSatisfy(c -> assertThat(c).isGreaterThanOrEqualTo(3));
    }

    @Test
    @DisplayName("Reporte de productos activos")
    void activeProducts() throws Exception {
        mvc.perform(auth(get("/api/reports/active-products"), admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].active", everyItem(is(true))))
                .andExpect(jsonPath("$[*].sku", not(hasItem("LIB-003"))))
                .andExpect(jsonPath("$[*].sku", hasItem("TEC-001")));
    }

    @Test
    @DisplayName("Resumen del dashboard")
    void summary() throws Exception {
        mvc.perform(auth(get("/api/reports/summary"), admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalProducts").isNumber())
                .andExpect(jsonPath("$.totalOrders").isNumber())
                .andExpect(jsonPath("$.totalRevenue").isNumber());
    }

    @Test
    @DisplayName("Auditoría: registro con contraseña enmascarada, login fallido y creación de orden")
    void auditTrail() throws Exception {
        String username = registerCustomer();
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"%s\",\"password\":\"incorrecta\"}".formatted(username)))
                .andExpect(status().isUnauthorized());

        mvc.perform(auth(get("/api/audit").param("action", "REGISTER").param("entity", "USER"), admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].details", containsString(username)))
                .andExpect(jsonPath("$.content[0].details", containsString("\"password\":\"***\"")))
                .andExpect(jsonPath("$.content[0].details", not(containsString(CUSTOMER_PASSWORD))));

        mvc.perform(auth(get("/api/audit").param("username", username).param("action", "LOGIN_FAILED"), admin))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].success").value(false));

        String customer = login(username, CUSTOMER_PASSWORD);
        String order = mvc.perform(auth(post("/api/orders/random"), customer))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Integer orderId = read(order, "$.id");
        mvc.perform(auth(get("/api/audit").param("username", username).param("entity", "ORDER"), admin))
                .andExpect(jsonPath("$.content[0].action").value("CREATE_RANDOM"))
                .andExpect(jsonPath("$.content[0].entityId").value(String.valueOf(orderId)))
                .andExpect(jsonPath("$.content[0].success").value(true));
    }

    @Test
    @DisplayName("Auditoría de registro: created_by/updated_by en las entidades")
    void entityAuditColumns() throws Exception {
        Integer product = createProduct(admin, uniqueSku(), "10.00", 1);
        mvc.perform(auth(get("/api/inventory/product/" + product), admin))
                .andExpect(jsonPath("$.updatedBy").value(ADMIN))
                .andExpect(jsonPath("$.updatedAt").isNotEmpty());
    }

    @Test
    @DisplayName("Usuarios: no se elimina un cliente con órdenes, sí uno sin órdenes")
    void deleteUsers() throws Exception {
        String users = mvc.perform(auth(get("/api/users").param("search", "ana.gomez"), admin))
                .andReturn().getResponse().getContentAsString();
        mvc.perform(auth(delete("/api/users/" + read(users, "$.content[0].id")), admin))
                .andExpect(status().isConflict());

        String fresh = registerCustomer();
        String found = mvc.perform(auth(get("/api/users").param("search", fresh), admin))
                .andReturn().getResponse().getContentAsString();
        mvc.perform(auth(delete("/api/users/" + read(found, "$.content[0].id")), admin))
                .andExpect(status().isNoContent());
    }
}
