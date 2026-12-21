package com.ecommerce.it;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Concurrencia real contra PostgreSQL: varias transacciones compiten por las mismas filas. */
class OrderConcurrencyIT extends AbstractIntegrationTest {

    private static final int THREADS = 6;
    private static final int ROUNDS = 10;

    @Test
    @DisplayName("Órdenes simultáneas con los productos en orden inverso no se bloquean entre sí ni descuadran el stock")
    void crossedOrdersDoNotDeadlock() throws Exception {
        String admin = adminToken();
        Integer a = createProduct(admin, uniqueSku(), "1000", 1000);
        Integer b = createProduct(admin, uniqueSku(), "1000", 1000);

        List<Integer> statuses = new ArrayList<>();
        for (int round = 0; round < ROUNDS; round++) {
            statuses.addAll(simultaneously(i -> createOrder(admin, i % 2 == 0 ? a : b, i % 2 == 0 ? b : a)));
        }

        assertThat(statuses).hasSize(THREADS * ROUNDS).containsOnly(201);
        assertThat(stock(admin, a)).isEqualTo(1000 - THREADS * ROUNDS);
        assertThat(stock(admin, b)).isEqualTo(1000 - THREADS * ROUNDS);
    }

    @Test
    @DisplayName("Compras simultáneas de las últimas unidades nunca venden más que el stock")
    void neverOversells() throws Exception {
        String admin = adminToken();
        Integer a = createProduct(admin, uniqueSku(), "1000", 2);
        Integer b = createProduct(admin, uniqueSku(), "1000", 1000);

        List<Integer> statuses = simultaneously(i -> createOrder(admin, a, b));

        assertThat(statuses).filteredOn(s -> s == 201).hasSize(2);
        assertThat(statuses).filteredOn(s -> s == 400).hasSize(THREADS - 2);
        assertThat(stock(admin, a)).isZero();
        assertThat(stock(admin, b)).isEqualTo(998);
    }

    @Test
    @DisplayName("Cancelar la misma orden varias veces a la vez devuelve las existencias una sola vez")
    void concurrentCancelRestoresStockOnce() throws Exception {
        String admin = adminToken();
        Integer a = createProduct(admin, uniqueSku(), "1000", 10);
        Integer b = createProduct(admin, uniqueSku(), "1000", 10);
        String body = mvc.perform(json(post("/api/orders"), admin, orderBody(a, b)))
                .andReturn().getResponse().getContentAsString();
        Integer orderId = read(body, "$.id");

        List<Integer> statuses = simultaneously(i -> mvc.perform(auth(patch("/api/orders/" + orderId + "/cancel"), admin))
                .andReturn().getResponse().getStatus());

        assertThat(statuses).filteredOn(s -> s == 200).hasSize(1);
        assertThat(stock(admin, a)).isEqualTo(10);
        assertThat(stock(admin, b)).isEqualTo(10);
    }

    private int createOrder(String token, Integer first, Integer second) throws Exception {
        return mvc.perform(json(post("/api/orders"), token, orderBody(first, second)))
                .andReturn().getResponse().getStatus();
    }

    private static String orderBody(Integer first, Integer second) {
        return "{\"items\":[{\"productId\":%d,\"quantity\":1},{\"productId\":%d,\"quantity\":1}]}"
                .formatted(first, second);
    }

    private int stock(String token, Integer productId) throws Exception {
        String body = mvc.perform(auth(get("/api/products/" + productId), token))
                .andReturn().getResponse().getContentAsString();
        return read(body, "$.stock");
    }

    private interface Task {
        Integer run(int index) throws Exception;
    }

    /** Lanza la tarea en todos los hilos a la vez (barrera) y devuelve los códigos HTTP. */
    private static List<Integer> simultaneously(Task task) throws Exception {
        CyclicBarrier barrier = new CyclicBarrier(THREADS);
        try (ExecutorService pool = Executors.newFixedThreadPool(THREADS)) {
            List<Callable<Integer>> calls = new ArrayList<>();
            for (int i = 0; i < THREADS; i++) {
                int index = i;
                calls.add(() -> {
                    barrier.await(10, TimeUnit.SECONDS);
                    return task.run(index);
                });
            }
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> f : pool.invokeAll(calls, 60, TimeUnit.SECONDS)) {
                statuses.add(f.get());
            }
            return statuses;
        }
    }
}
