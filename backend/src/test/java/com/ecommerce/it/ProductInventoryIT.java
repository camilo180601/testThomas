package com.ecommerce.it;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class ProductInventoryIT extends AbstractIntegrationTest {

    private String admin;

    @BeforeEach
    void setUp() throws Exception {
        admin = adminToken();
    }

    private Integer createProduct(String sku, int stock) throws Exception {
        return createProduct(admin, sku, "12500.50", stock);
    }

    private static String sku() {
        return uniqueSku();
    }

    @Test
    @DisplayName("Búsqueda combinando categoría, rango de precio y orden descendente")
    void searchByCategoryAndPriceRange() throws Exception {
        String body = mvc.perform(auth(get("/api/products"), admin)
                        .param("category", "Tecnología").param("minPrice", "100000").param("maxPrice", "2000000")
                        .param("sort", "price,desc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].category", everyItem(org.hamcrest.Matchers.is("Tecnología"))))
                .andExpect(jsonPath("$.content[*].price", everyItem(greaterThanOrEqualTo(100000.0))))
                .andExpect(jsonPath("$.content[*].price", everyItem(lessThanOrEqualTo(2000000.0))))
                .andReturn().getResponse().getContentAsString();
        List<Double> prices = read(body, "$.content[*].price");
        assertThat(prices).isNotEmpty().isSortedAccordingTo((a, b) -> Double.compare(b, a));
    }

    @Test
    @DisplayName("Texto libre busca en nombre, SKU, categoría y descripción sin distinguir mayúsculas")
    void freeTextSearch() throws Exception {
        mvc.perform(auth(get("/api/products"), admin).param("q", "LIBROS"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3));
        mvc.perform(auth(get("/api/products"), admin).param("q", "eric evans"))
                .andExpect(jsonPath("$.content[0].sku").value("LIB-002"));
    }

    @Test
    @DisplayName("Filtros de estado y existencias excluyen productos inactivos o agotados")
    void activeAndInStockFilters() throws Exception {
        mvc.perform(auth(get("/api/products"), admin).param("active", "true").param("inStock", "true").param("size", "50"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].sku", not(hasItem("LIB-003"))))
                .andExpect(jsonPath("$.content[*].stock", everyItem(greaterThan(0))));
    }

    @Test
    @DisplayName("La paginación respeta tamaño y número de página")
    void pagination() throws Exception {
        mvc.perform(auth(get("/api/products"), admin).param("size", "5").param("page", "1"))
                .andExpect(jsonPath("$.size").value(5))
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.content.length()").value(5));
    }

    @Test
    @DisplayName("CRUD de producto: crear con inventario, editar, desactivar y eliminar")
    void productCrud() throws Exception {
        String sku = sku();
        Integer id = createProduct(sku.toLowerCase(), 7);

        mvc.perform(auth(get("/api/products/" + id), admin))
                .andExpect(jsonPath("$.sku").value(sku))
                .andExpect(jsonPath("$.stock").value(7));
        mvc.perform(auth(get("/api/inventory/product/" + id), admin))
                .andExpect(jsonPath("$.quantity").value(7))
                .andExpect(jsonPath("$.minStock").value(2));

        mvc.perform(json(put("/api/products/" + id), admin, """
                        {"sku":"%s","name":"Renombrado","category":"Pruebas","price":99.99,"active":true,"minStock":3}
                        """.formatted(sku)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Renombrado"))
                .andExpect(jsonPath("$.minStock").value(3));

        mvc.perform(auth(patch("/api/products/" + id + "/status").param("active", "false"), admin))
                .andExpect(jsonPath("$.active").value(false));

        mvc.perform(auth(delete("/api/products/" + id), admin)).andExpect(status().isNoContent());
        mvc.perform(auth(get("/api/products/" + id), admin)).andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("SKU duplicado responde 409 y precio inválido 400")
    void productValidation() throws Exception {
        mvc.perform(json(post("/api/products"), admin, """
                        {"sku":"TEC-001","name":"Duplicado","category":"X","price":10}
                        """)).andExpect(status().isConflict());
        mvc.perform(json(post("/api/products"), admin, """
                        {"sku":"NEW-1","name":"Gratis","category":"X","price":0}
                        """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.price").value("El precio debe ser mayor a 0"));
    }

    @Test
    @DisplayName("Un producto con ventas no se elimina")
    void cannotDeleteSoldProduct() throws Exception {
        String body = mvc.perform(auth(get("/api/products"), admin).param("sku", "TEC-002"))
                .andReturn().getResponse().getContentAsString();
        Integer id = read(body, "$.content[0].id");
        mvc.perform(auth(delete("/api/products/" + id), admin))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", org.hamcrest.Matchers.containsString("ventas registradas")));
    }

    @Test
    @DisplayName("Ajustes de inventario: entrada, salida, conteo y salida mayor al stock")
    void stockAdjustments() throws Exception {
        Integer id = createProduct(sku(), 10);
        String url = "/api/inventory/product/" + id + "/adjust";

        mvc.perform(json(post(url), admin, "{\"type\":\"IN\",\"quantity\":5,\"reason\":\"Compra\"}"))
                .andExpect(jsonPath("$.quantity").value(15));
        mvc.perform(json(post(url), admin, "{\"type\":\"OUT\",\"quantity\":3,\"reason\":\"Merma\"}"))
                .andExpect(jsonPath("$.quantity").value(12));
        mvc.perform(json(post(url), admin, "{\"type\":\"SET\",\"quantity\":1,\"minStock\":4,\"reason\":\"Conteo\"}"))
                .andExpect(jsonPath("$.quantity").value(1))
                .andExpect(jsonPath("$.lowStock").value(true));
        mvc.perform(json(post(url), admin, "{\"type\":\"OUT\",\"quantity\":2,\"reason\":\"Error\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(json(post(url), admin, "{\"type\":\"IN\",\"quantity\":1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.reason").exists());
    }

    @Test
    @DisplayName("Filtro de stock bajo del inventario")
    void lowStockFilter() throws Exception {
        mvc.perform(auth(get("/api/inventory"), admin).param("lowStock", "true").param("size", "50"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].lowStock", everyItem(org.hamcrest.Matchers.is(true))))
                .andExpect(jsonPath("$.content[*].sku", hasItem("LIB-003")));
    }
}
