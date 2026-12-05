package com.ecommerce.config;

import com.ecommerce.order.OrderRepository;
import com.ecommerce.order.OrderService;
import com.ecommerce.product.ProductRepository;
import com.ecommerce.user.Role;
import com.ecommerce.user.User;
import com.ecommerce.user.UserRepository;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/** Crea usuarios y órdenes de demostración la primera vez que arranca la aplicación. */
@Slf4j
@Component
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true")
@RequiredArgsConstructor
public class DataInitializer implements ApplicationRunner {

    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final OrderService orderService;
    private final PasswordEncoder passwordEncoder;
    private final TransactionTemplate transactionTemplate;

    @Value("${app.seed.admin-password}")
    private String adminPassword;

    @Value("${app.seed.customer-password}")
    private String customerPassword;

    @Override
    public void run(ApplicationArguments args) {
        if (userRepository.count() > 0) {
            return;
        }
        transactionTemplate.executeWithoutResult(status -> {
            user("admin", "admin@ecommerce.com", "Administrador General", Role.ADMIN, adminPassword);
            User ana = user("ana.gomez", "ana.gomez@correo.com", "Ana Gómez", Role.CUSTOMER, customerPassword);
            User carlos = user("carlos.ruiz", "carlos.ruiz@correo.com", "Carlos Ruiz", Role.CUSTOMER, customerPassword);
            User laura = user("laura.diaz", "laura.diaz@correo.com", "Laura Díaz", Role.CUSTOMER, customerPassword);
            user("pedro.mora", "pedro.mora@correo.com", "Pedro Mora", Role.CUSTOMER, customerPassword);
            if (orderRepository.count() == 0) {
                seedOrders(ana, carlos, laura);
            }
        });
        log.info("Datos de demostración creados (admin / {} y clientes con contraseña de demo)", "***");
    }

    private void seedOrders(User ana, User carlos, User laura) {
        Map<String, Long> ids = new LinkedHashMap<>();
        productRepository.findAll().forEach(p -> ids.put(p.getSku(), p.getId()));
        List<Map<String, Integer>> anaOrders = List.of(
                Map.of("TEC-002", 2, "TEC-003", 1),
                Map.of("LIB-001", 1),
                Map.of("TEC-002", 1, "DEP-001", 2),
                Map.of("TEC-005", 1));
        anaOrders.forEach(o -> place(ana, o, ids));
        place(carlos, Map.of("HOG-001", 1, "HOG-002", 1), ids);
        place(carlos, Map.of("TEC-002", 3), ids);
        place(laura, Map.of("DEP-003", 2, "DEP-002", 1), ids);
    }

    private void place(User customer, Map<String, Integer> bySku, Map<String, Long> ids) {
        Map<Long, Integer> items = new LinkedHashMap<>();
        bySku.forEach((sku, qty) -> items.put(ids.get(sku), qty));
        orderService.placeOrder(customer, items, false);
    }

    private User user(String username, String email, String fullName, Role role, String rawPassword) {
        User u = new User();
        u.setUsername(username);
        u.setEmail(email);
        u.setFullName(fullName);
        u.setRole(role);
        u.setPassword(passwordEncoder.encode(rawPassword));
        u.setActive(true);
        return userRepository.save(u);
    }
}
