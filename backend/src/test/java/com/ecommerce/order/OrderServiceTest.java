package com.ecommerce.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ecommerce.TestSecurity;
import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.discount.DiscountService;
import com.ecommerce.discount.dto.DiscountResult;
import com.ecommerce.inventory.Inventory;
import com.ecommerce.inventory.InventoryService;
import com.ecommerce.order.dto.OrderItemRequest;
import com.ecommerce.order.dto.OrderRequest;
import com.ecommerce.order.dto.OrderResponse;
import com.ecommerce.product.Product;
import com.ecommerce.product.ProductRepository;
import com.ecommerce.product.ProductService;
import com.ecommerce.user.Role;
import com.ecommerce.user.User;
import com.ecommerce.user.UserService;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock
    private OrderRepository orderRepository;
    @Mock
    private ProductService productService;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private InventoryService inventoryService;
    @Mock
    private DiscountService discountService;
    @Mock
    private UserService userService;

    private OrderService service;
    private User customer;
    private Product mouse;
    private Product keyboard;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(Instant.parse("2025-05-15T17:00:00Z"), ZoneId.of("America/Bogota"));
        service = new OrderService(orderRepository, productService, productRepository, inventoryService,
                discountService, userService, clock, new Random(42));
        customer = user(1L, "ana", Role.CUSTOMER);
        mouse = product(10L, "Mouse", "50000.00", 20);
        keyboard = product(11L, "Teclado", "150000.00", 5);
        TestSecurity.loginAs("ana", "CUSTOMER");
    }

    @AfterEach
    void tearDown() {
        TestSecurity.clear();
    }

    @Test
    void createsOrderWithTotalsAndDiscount() {
        when(userService.getByUsername("ana")).thenReturn(customer);
        when(productService.getEntity(10L)).thenReturn(mouse);
        when(productService.getEntity(11L)).thenReturn(keyboard);
        when(discountService.calculate(any(), eq(false), eq(1L), any()))
                .thenReturn(new DiscountResult(new BigDecimal("10"), new BigDecimal("25000.00"), List.of("RANGO_FECHAS 10%")));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderResponse res = service.create(new OrderRequest(null, List.of(
                new OrderItemRequest(10L, 2), new OrderItemRequest(11L, 1))));

        assertThat(res.subtotal()).isEqualByComparingTo("250000.00");
        assertThat(res.discountAmount()).isEqualByComparingTo("25000.00");
        assertThat(res.total()).isEqualByComparingTo("225000.00");
        assertThat(res.appliedDiscounts()).containsExactly("RANGO_FECHAS 10%");
        assertThat(res.items()).hasSize(2);
        assertThat(res.status()).isEqualTo(OrderStatus.PENDING);
        verify(inventoryService).decrease(mouse, 2);
        verify(inventoryService).decrease(keyboard, 1);
    }

    @Test
    void mergesDuplicatedProductsInRequest() {
        when(userService.getByUsername("ana")).thenReturn(customer);
        when(productService.getEntity(10L)).thenReturn(mouse);
        when(discountService.calculate(any(), anyBoolean(), any(), any())).thenReturn(DiscountResult.none());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderResponse res = service.create(new OrderRequest(null, List.of(
                new OrderItemRequest(10L, 1), new OrderItemRequest(10L, 3))));

        assertThat(res.items()).singleElement().satisfies(i -> assertThat(i.quantity()).isEqualTo(4));
        verify(inventoryService).decrease(mouse, 4);
    }

    @Test
    void locksInventoriesInAscendingProductIdToAvoidDeadlocks() {
        when(userService.getByUsername("ana")).thenReturn(customer);
        when(productService.getEntity(10L)).thenReturn(mouse);
        when(productService.getEntity(11L)).thenReturn(keyboard);
        when(discountService.calculate(any(), anyBoolean(), any(), any())).thenReturn(DiscountResult.none());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        service.create(new OrderRequest(null, List.of(new OrderItemRequest(11L, 1), new OrderItemRequest(10L, 1))));

        InOrder inOrder = inOrder(inventoryService);
        inOrder.verify(inventoryService).decrease(mouse, 1);
        inOrder.verify(inventoryService).decrease(keyboard, 1);
    }

    @Test
    void rejectsInactiveProduct() {
        mouse.setActive(false);
        when(productService.getEntity(10L)).thenReturn(mouse);
        assertThatThrownBy(() -> service.placeOrder(customer, Map.of(10L, 1), false))
                .isInstanceOf(BusinessException.class).hasMessageContaining("no está disponible");
        verify(orderRepository, never()).save(any());
    }

    @Test
    void rejectsInactiveCustomer() {
        customer.setActive(false);
        assertThatThrownBy(() -> service.placeOrder(customer, Map.of(10L, 1), false))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void randomOrderPicksAvailableProductsAndFlagsOrder() {
        when(userService.getByUsername("ana")).thenReturn(customer);
        when(productRepository.findAvailableForSale()).thenReturn(List.of(mouse, keyboard));
        // el pedido aleatorio puede elegir uno o ambos productos
        lenient().when(productService.getEntity(10L)).thenReturn(mouse);
        lenient().when(productService.getEntity(11L)).thenReturn(keyboard);
        when(discountService.calculate(any(), eq(true), eq(1L), any()))
                .thenReturn(new DiscountResult(new BigDecimal("50"), BigDecimal.ONE, List.of("PEDIDO_ALEATORIO 50%")));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderResponse res = service.createRandom(null);

        assertThat(res.randomOrder()).isTrue();
        assertThat(res.items()).isNotEmpty().hasSizeLessThanOrEqualTo(OrderService.RANDOM_MAX_PRODUCTS);
        assertThat(res.items()).allSatisfy(i -> assertThat(i.quantity()).isBetween(1, OrderService.RANDOM_MAX_UNITS));
        assertThat(res.appliedDiscounts()).containsExactly("PEDIDO_ALEATORIO 50%");
    }

    @Test
    void randomOrderFailsWithoutStock() {
        when(productRepository.findAvailableForSale()).thenReturn(List.of());
        assertThatThrownBy(() -> service.createRandom(null)).isInstanceOf(BusinessException.class);
    }

    @Test
    void cancellingRestoresStock() {
        Order order = order(OrderStatus.PENDING);
        when(orderRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(order));

        OrderResponse res = service.cancel(5L);

        assertThat(res.status()).isEqualTo(OrderStatus.CANCELLED);
        verify(inventoryService).increase(mouse, 2);
    }

    @Test
    void customerCannotCancelShippedOrder() {
        when(orderRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(order(OrderStatus.SHIPPED)));
        assertThatThrownBy(() -> service.cancel(5L)).isInstanceOf(BusinessException.class);
        verify(inventoryService, never()).increase(any(), anyInt());
    }

    @ParameterizedTest(name = "{0} -> {1}")
    @CsvSource({"PENDING,PAID", "PENDING,CANCELLED", "PAID,SHIPPED", "PAID,CANCELLED", "SHIPPED,DELIVERED"})
    void allowsValidTransitions(OrderStatus from, OrderStatus to) {
        when(orderRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(order(from)));
        assertThat(service.updateStatus(5L, to).status()).isEqualTo(to);
    }

    @ParameterizedTest(name = "{0} -> {1}")
    @CsvSource({"PENDING,DELIVERED", "PENDING,SHIPPED", "PENDING,PENDING", "PAID,PENDING", "PAID,DELIVERED",
        "SHIPPED,PAID", "SHIPPED,CANCELLED", "DELIVERED,PAID", "DELIVERED,CANCELLED", "CANCELLED,PENDING",
        "CANCELLED,CANCELLED"})
    void rejectsInvalidTransitions(OrderStatus from, OrderStatus to) {
        Order order = order(from);
        when(orderRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(order));
        assertThatThrownBy(() -> service.updateStatus(5L, to)).isInstanceOf(BusinessException.class)
                .hasMessage("Una orden en estado %s no puede pasar a %s".formatted(from.getLabel(), to.getLabel()));
        assertThat(order.getStatus()).isEqualTo(from);
        verify(inventoryService, never()).increase(any(), anyInt());
    }

    @Test
    void customerCannotSeeOthersOrders() {
        TestSecurity.loginAs("carlos", "CUSTOMER");
        when(orderRepository.findById(5L)).thenReturn(Optional.of(order(OrderStatus.PENDING)));
        assertThatThrownBy(() -> service.findById(5L)).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void adminCanCreateOrderForCustomer() {
        TestSecurity.loginAs("admin", "ADMIN");
        when(userService.getEntity(1L)).thenReturn(customer);
        when(productService.getEntity(10L)).thenReturn(mouse);
        when(discountService.calculate(any(), anyBoolean(), any(), any())).thenReturn(DiscountResult.none());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderResponse res = service.create(new OrderRequest(1L, List.of(new OrderItemRequest(10L, 1))));

        assertThat(res.customerUsername()).isEqualTo("ana");
    }

    @Test
    void deletingActiveOrderRestoresStock() {
        Order order = order(OrderStatus.PAID);
        when(orderRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(order));
        service.delete(5L);
        verify(inventoryService).increase(mouse, 2);
        verify(orderRepository).delete(order);
    }

    private Order order(OrderStatus status) {
        Order order = new Order();
        order.setId(5L);
        order.setCustomer(customer);
        order.setStatus(status);
        OrderItem item = new OrderItem();
        item.setProduct(mouse);
        item.setQuantity(2);
        item.setUnitPrice(mouse.getPrice());
        item.setLineTotal(mouse.getPrice().multiply(BigDecimal.TWO));
        order.addItem(item);
        return order;
    }

    private static User user(Long id, String username, Role role) {
        User u = new User();
        u.setId(id);
        u.setUsername(username);
        u.setFullName(username);
        u.setRole(role);
        u.setActive(true);
        return u;
    }

    private static Product product(Long id, String name, String price, int stock) {
        Product p = new Product();
        p.setId(id);
        p.setSku("SKU-" + id);
        p.setName(name);
        p.setPrice(new BigDecimal(price));
        p.setActive(true);
        Inventory inv = new Inventory();
        inv.setProduct(p);
        inv.setQuantity(stock);
        p.setInventory(inv);
        return p;
    }
}
