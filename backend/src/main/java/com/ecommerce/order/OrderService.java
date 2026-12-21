package com.ecommerce.order;

import com.ecommerce.audit.Auditable;
import com.ecommerce.common.PageResponse;
import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.discount.DiscountService;
import com.ecommerce.discount.dto.DiscountResult;
import com.ecommerce.inventory.InventoryService;
import com.ecommerce.order.dto.OrderItemRequest;
import com.ecommerce.order.dto.OrderRequest;
import com.ecommerce.order.dto.OrderResponse;
import com.ecommerce.product.Product;
import com.ecommerce.product.ProductRepository;
import com.ecommerce.product.ProductService;
import com.ecommerce.security.SecurityUtils;
import com.ecommerce.user.User;
import com.ecommerce.user.UserService;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.TreeMap;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OrderService {

    static final int RANDOM_MAX_PRODUCTS = 3;
    static final int RANDOM_MAX_UNITS = 3;

    private final OrderRepository orderRepository;
    private final ProductService productService;
    private final ProductRepository productRepository;
    private final InventoryService inventoryService;
    private final DiscountService discountService;
    private final UserService userService;
    private final Clock clock;
    private final Random random;

    @Transactional
    @Auditable(action = "CREATE", entity = "ORDER")
    public OrderResponse create(OrderRequest req) {
        Map<Long, Integer> items = new LinkedHashMap<>();
        for (OrderItemRequest item : req.items()) {
            items.merge(item.productId(), item.quantity(), Integer::sum);
        }
        return OrderResponse.from(placeOrder(resolveCustomer(req.customerId()), items, false));
    }

    /** Pedido aleatorio: el sistema elige entre 1 y 3 productos disponibles con cantidades aleatorias. */
    @Transactional
    @Auditable(action = "CREATE_RANDOM", entity = "ORDER")
    public OrderResponse createRandom(Long customerId) {
        List<Product> available = new ArrayList<>(productRepository.findAvailableForSale());
        if (available.isEmpty()) {
            throw new BusinessException("No hay productos con existencias para generar un pedido aleatorio");
        }
        Collections.shuffle(available, random);
        int productCount = 1 + random.nextInt(Math.min(RANDOM_MAX_PRODUCTS, available.size()));
        Map<Long, Integer> items = new LinkedHashMap<>();
        for (Product p : available.subList(0, productCount)) {
            items.put(p.getId(), 1 + random.nextInt(Math.min(RANDOM_MAX_UNITS, p.getStock())));
        }
        return OrderResponse.from(placeOrder(resolveCustomer(customerId), items, true));
    }

    /** Registra la orden: valida productos, descuenta inventario y aplica las reglas de descuento vigentes. */
    @Transactional
    public Order placeOrder(User customer, Map<Long, Integer> items, boolean randomOrder) {
        if (items.isEmpty()) {
            throw new BusinessException("La orden debe tener al menos un producto");
        }
        if (!customer.isActive()) {
            throw new BusinessException("El cliente está inactivo");
        }
        Order order = new Order();
        order.setCustomer(customer);
        order.setRandomOrder(randomOrder);
        BigDecimal subtotal = BigDecimal.ZERO;
        // Orden ascendente por id: todas las transacciones bloquean los inventarios en la misma secuencia
        // y dos órdenes con los mismos productos no pueden esperarse mutuamente (deadlock).
        for (Map.Entry<Long, Integer> entry : new TreeMap<>(items).entrySet()) {
            Product product = productService.getEntity(entry.getKey());
            if (!product.isActive()) {
                throw new BusinessException("El producto '" + product.getName() + "' no está disponible");
            }
            inventoryService.decrease(product, entry.getValue());
            OrderItem item = new OrderItem();
            item.setProduct(product);
            item.setQuantity(entry.getValue());
            item.setUnitPrice(product.getPrice());
            item.setLineTotal(product.getPrice().multiply(BigDecimal.valueOf(entry.getValue())));
            order.addItem(item);
            subtotal = subtotal.add(item.getLineTotal());
        }
        DiscountResult discount = discountService.calculate(subtotal, randomOrder, customer.getId(),
                LocalDateTime.now(clock));
        order.setSubtotal(subtotal);
        order.setDiscountPercentage(discount.percentage());
        order.setDiscountAmount(discount.amount());
        order.setTotal(subtotal.subtract(discount.amount()));
        order.setDiscountDetails(String.join("; ", discount.appliedDiscounts()));
        return orderRepository.save(order);
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderResponse> search(Long customerId, OrderStatus status, LocalDateTime from,
                                              LocalDateTime to, Pageable pageable) {
        Long effectiveCustomer = SecurityUtils.isAdmin()
                ? customerId : userService.getByUsername(SecurityUtils.currentUsername()).getId();
        return PageResponse.of(orderRepository.search(effectiveCustomer, status, from, to, pageable)
                .map(OrderResponse::from));
    }

    @Transactional(readOnly = true)
    public OrderResponse findById(Long id) {
        return OrderResponse.from(checkAccess(getEntity(id)));
    }

    @Transactional
    @Auditable(action = "UPDATE_STATUS", entity = "ORDER")
    public OrderResponse updateStatus(Long id, OrderStatus newStatus) {
        Order order = getForUpdate(id);
        changeStatus(order, newStatus);
        return OrderResponse.from(order);
    }

    /** El cliente solo puede cancelar sus propias órdenes mientras estén pendientes. */
    @Transactional
    @Auditable(action = "CANCEL", entity = "ORDER")
    public OrderResponse cancel(Long id) {
        Order order = checkAccess(getForUpdate(id));
        if (!SecurityUtils.isAdmin() && order.getStatus() != OrderStatus.PENDING) {
            throw new BusinessException("Solo se pueden cancelar órdenes pendientes");
        }
        changeStatus(order, OrderStatus.CANCELLED);
        return OrderResponse.from(order);
    }

    @Transactional
    @Auditable(action = "DELETE", entity = "ORDER")
    public void delete(Long id) {
        Order order = getForUpdate(id);
        if (order.getStatus() != OrderStatus.CANCELLED) {
            restoreStock(order);
        }
        orderRepository.delete(order);
    }

    private void changeStatus(Order order, OrderStatus newStatus) {
        if (!order.getStatus().next().contains(newStatus)) {
            throw new BusinessException("Una orden en estado %s no puede pasar a %s"
                    .formatted(order.getStatus().getLabel(), newStatus.getLabel()));
        }
        if (newStatus == OrderStatus.CANCELLED) {
            restoreStock(order);
        }
        order.setStatus(newStatus);
    }

    private void restoreStock(Order order) {
        order.getItems().stream()
                .sorted(Comparator.comparing((OrderItem i) -> i.getProduct().getId()))
                .forEach(i -> inventoryService.increase(i.getProduct(), i.getQuantity()));
    }

    private User resolveCustomer(Long customerId) {
        if (customerId != null && SecurityUtils.isAdmin()) {
            return userService.getEntity(customerId);
        }
        return userService.getByUsername(SecurityUtils.currentUsername());
    }

    private Order checkAccess(Order order) {
        if (!SecurityUtils.isAdmin()
                && !order.getCustomer().getUsername().equalsIgnoreCase(SecurityUtils.currentUsername())) {
            throw new AccessDeniedException("La orden no pertenece al usuario");
        }
        return order;
    }

    private Order getForUpdate(Long id) {
        return orderRepository.findByIdForUpdate(id).orElseThrow(() -> new ResourceNotFoundException("Orden", id));
    }

    private Order getEntity(Long id) {
        return orderRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Orden", id));
    }
}
