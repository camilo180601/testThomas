package com.ecommerce.it;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Casos especiales de la prueba: descuento por rango, pedido aleatorio y cliente frecuente. */
class OrderDiscountIT extends AbstractIntegrationTest {

    private String admin;

    @BeforeEach
    void setUp() throws Exception {
        admin = adminToken();
    }

    private String order(String token, int productId, int quantity) throws Exception {
        return mvc.perform(json(post("/api/orders"), token,
                        "{\"items\":[{\"productId\":%d,\"quantity\":%d}]}".formatted(productId, quantity)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
    }

    private int stock(int productId) throws Exception {
        String body = mvc.perform(auth(get("/api/products/" + productId), admin)).andReturn().getResponse().getContentAsString();
        return read(body, "$.stock");
    }

    private static BigDecimal decimal(String json, String path) {
        return new BigDecimal(String.valueOf((Object) read(json, path)));
    }

    @Test
    @SuppressWarnings("unchecked")
    @DisplayName("a) Orden dentro del rango: 10 %, totales correctos y stock descontado")
    void rangeDiscount() throws Exception {
        Integer product = createProduct(admin, uniqueSku(), "20000.00", 10);
        String customer = login(registerCustomer(), CUSTOMER_PASSWORD);

        String body = order(customer, product, 3);

        assertThat(decimal(body, "$.subtotal")).isEqualByComparingTo("60000.00");
        assertThat(decimal(body, "$.discountPercentage")).isEqualByComparingTo("10");
        assertThat(decimal(body, "$.discountAmount")).isEqualByComparingTo("6000.00");
        assertThat(decimal(body, "$.total")).isEqualByComparingTo("54000.00");
        assertThat((List<String>) read(body, "$.appliedDiscounts")).containsExactly("RANGO_FECHAS 10%");
        assertThat(stock(product)).isEqualTo(7);
    }

    @Test
    @DisplayName("b) Pedido aleatorio dentro del rango: 50 %")
    void randomOrderDiscount() throws Exception {
        String customer = login(registerCustomer(), CUSTOMER_PASSWORD);

        mvc.perform(auth(post("/api/orders/random"), customer))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.randomOrder").value(true))
                .andExpect(jsonPath("$.discountPercentage").value(50.0))
                .andExpect(jsonPath("$.appliedDiscounts", contains("PEDIDO_ALEATORIO 50%")))
                .andExpect(jsonPath("$.items.length()").value(org.hamcrest.Matchers.allOf(
                        org.hamcrest.Matchers.greaterThanOrEqualTo(1), org.hamcrest.Matchers.lessThanOrEqualTo(3))));
    }

    @Test
    @SuppressWarnings("unchecked")
    @DisplayName("c) Al llegar a 3 órdenes el cliente pasa a ser frecuente y suma 5 %")
    void becomesFrequentCustomer() throws Exception {
        Integer product = createProduct(admin, uniqueSku(), "1000.00", 50);
        String customer = login(registerCustomer(), CUSTOMER_PASSWORD);

        for (int i = 0; i < 3; i++) {
            assertThat(decimal(order(customer, product, 1), "$.discountPercentage")).isEqualByComparingTo("10");
        }
        String fourth = order(customer, product, 1);
        assertThat(decimal(fourth, "$.discountPercentage")).isEqualByComparingTo("15");
        assertThat((List<String>) read(fourth, "$.appliedDiscounts"))
                .containsExactly("RANGO_FECHAS 10%", "CLIENTE_FRECUENTE 5%");

        mvc.perform(auth(get("/api/discounts/status"), customer))
                .andExpect(jsonPath("$.frequentCustomer").value(true))
                .andExpect(jsonPath("$.normalOrderPct").value(15.0))
                .andExpect(jsonPath("$.randomOrderPct").value(55.0));
        mvc.perform(auth(post("/api/orders/random"), customer))
                .andExpect(jsonPath("$.discountPercentage").value(55.0));
    }

    @Test
    @DisplayName("Fuera del rango no aplica ningún descuento, ni aleatorio ni de cliente frecuente")
    void noDiscountOutsideRange() throws Exception {
        String original = mvc.perform(auth(get("/api/discounts/settings"), admin)).andReturn().getResponse().getContentAsString();
        try {
            mvc.perform(json(put("/api/discounts/settings"), admin, """
                            {"rangeStart":"2020-01-01T00:00:00","rangeEnd":"2020-01-31T23:59:59","rangeDiscountPct":10,
                             "randomOrderDiscountPct":50,"frequentCustomerDiscountPct":5,"frequentCustomerMinOrders":3,
                             "enabled":true}
                            """))
                    .andExpect(status().isOk());
            String frequent = login("ana.gomez", CUSTOMER_PASSWORD);

            mvc.perform(auth(post("/api/orders/random"), frequent))
                    .andExpect(jsonPath("$.discountPercentage").value(0))
                    .andExpect(jsonPath("$.appliedDiscounts", empty()));
            mvc.perform(auth(get("/api/discounts/status"), frequent))
                    .andExpect(jsonPath("$.promotionActive").value(false))
                    .andExpect(jsonPath("$.randomOrderPct").value(0));
        } finally {
            mvc.perform(json(put("/api/discounts/settings"), admin, original)).andExpect(status().isOk());
        }
    }

    @Test
    @DisplayName("El rango de fechas debe ser válido")
    void invalidRange() throws Exception {
        mvc.perform(json(put("/api/discounts/settings"), admin, """
                        {"rangeStart":"2030-01-01T00:00:00","rangeEnd":"2029-01-01T00:00:00","rangeDiscountPct":10,
                         "randomOrderDiscountPct":50,"frequentCustomerDiscountPct":5,"frequentCustomerMinOrders":3,
                         "enabled":true}
                        """))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Stock insuficiente rechaza toda la orden sin descontar ningún producto")
    void insufficientStockRollsBack() throws Exception {
        Integer plenty = createProduct(admin, uniqueSku(), "100.00", 10);
        Integer scarce = createProduct(admin, uniqueSku(), "100.00", 1);
        String customer = login(registerCustomer(), CUSTOMER_PASSWORD);

        mvc.perform(json(post("/api/orders"), customer, """
                        {"items":[{"productId":%d,"quantity":5},{"productId":%d,"quantity":2}]}
                        """.formatted(plenty, scarce)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", org.hamcrest.Matchers.containsString("Stock insuficiente")));

        assertThat(stock(plenty)).isEqualTo(10);
        assertThat(stock(scarce)).isEqualTo(1);
    }

    @Test
    @DisplayName("Una orden vacía es rechazada")
    void emptyOrder() throws Exception {
        mvc.perform(json(post("/api/orders"), admin, "{\"items\":[]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.items").exists());
    }

    @Test
    @DisplayName("El cliente cancela su orden pendiente y el stock se devuelve")
    void cancelRestoresStock() throws Exception {
        Integer product = createProduct(admin, uniqueSku(), "500.00", 5);
        String customer = login(registerCustomer(), CUSTOMER_PASSWORD);
        Integer orderId = read(order(customer, product, 4), "$.id");
        assertThat(stock(product)).isEqualTo(1);

        mvc.perform(auth(patch("/api/orders/" + orderId + "/cancel"), customer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));
        assertThat(stock(product)).isEqualTo(5);

        mvc.perform(auth(patch("/api/orders/" + orderId + "/cancel"), customer)).andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Un cliente solo ve sus órdenes y no puede cambiar estados")
    void customerIsolation() throws Exception {
        Integer product = createProduct(admin, uniqueSku(), "500.00", 5);
        String owner = login(registerCustomer(), CUSTOMER_PASSWORD);
        String other = login(registerCustomer(), CUSTOMER_PASSWORD);
        Integer orderId = read(order(owner, product, 1), "$.id");

        mvc.perform(auth(get("/api/orders/" + orderId), other)).andExpect(status().isForbidden());
        mvc.perform(auth(get("/api/orders"), other)).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(auth(get("/api/orders"), owner)).andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(json(patch("/api/orders/" + orderId + "/status"), owner, "{\"status\":\"PAID\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("El administrador avanza los estados en orden, sin saltos; DELIVERED es final")
    void statusLifecycle() throws Exception {
        Integer product = createProduct(admin, uniqueSku(), "500.00", 5);
        Integer orderId = read(order(login(registerCustomer(), CUSTOMER_PASSWORD), product, 1), "$.id");
        mvc.perform(json(patch("/api/orders/" + orderId + "/status"), admin, "{\"status\":\"DELIVERED\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Una orden en estado Pendiente no puede pasar a Entregada"));
        for (String s : new String[] {"PAID", "SHIPPED", "DELIVERED"}) {
            mvc.perform(json(patch("/api/orders/" + orderId + "/status"), admin, "{\"status\":\"%s\"}".formatted(s)))
                    .andExpect(jsonPath("$.status").value(s));
        }
        mvc.perform(json(patch("/api/orders/" + orderId + "/status"), admin, "{\"status\":\"CANCELLED\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("El administrador registra órdenes a nombre de un cliente y puede eliminarlas devolviendo stock")
    void adminOrderForCustomerAndDelete() throws Exception {
        Integer product = createProduct(admin, uniqueSku(), "500.00", 5);
        String username = registerCustomer();
        String users = mvc.perform(auth(get("/api/users").param("search", username), admin))
                .andReturn().getResponse().getContentAsString();
        Integer customerId = read(users, "$.content[0].id");

        String body = mvc.perform(json(post("/api/orders"), admin, """
                        {"customerId":%d,"items":[{"productId":%d,"quantity":2}]}
                        """.formatted(customerId, product)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.customerUsername").value(username))
                .andExpect(jsonPath("$.createdBy").value(ADMIN))
                .andReturn().getResponse().getContentAsString();
        assertThat(stock(product)).isEqualTo(3);

        mvc.perform(auth(delete("/api/orders/" + read(body, "$.id")), admin)).andExpect(status().isNoContent());
        assertThat(stock(product)).isEqualTo(5);
    }
}
