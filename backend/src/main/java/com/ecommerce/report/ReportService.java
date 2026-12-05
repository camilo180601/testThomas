package com.ecommerce.report;

import com.ecommerce.discount.DiscountService;
import com.ecommerce.inventory.InventoryRepository;
import com.ecommerce.order.OrderItemRepository;
import com.ecommerce.order.OrderRepository;
import com.ecommerce.order.OrderStatus;
import com.ecommerce.product.ProductRepository;
import com.ecommerce.product.dto.ProductResponse;
import com.ecommerce.report.dto.DashboardSummary;
import com.ecommerce.report.dto.TopCustomerResponse;
import com.ecommerce.report.dto.TopProductResponse;
import com.ecommerce.user.UserRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Los reportes excluyen órdenes canceladas. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReportService {

    public static final int TOP_LIMIT = 5;

    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final InventoryRepository inventoryRepository;
    private final UserRepository userRepository;
    private final DiscountService discountService;

    public List<ProductResponse> activeProducts() {
        return productRepository.findByActiveTrueOrderByNameAsc().stream().map(ProductResponse::from).toList();
    }

    public List<TopProductResponse> topSellingProducts() {
        return orderItemRepository.findTopSelling(OrderStatus.CANCELLED, PageRequest.of(0, TOP_LIMIT));
    }

    public List<TopCustomerResponse> topCustomers() {
        int minOrders = discountService.findSettings().frequentCustomerMinOrders();
        return orderRepository.findTopCustomers(OrderStatus.CANCELLED, PageRequest.of(0, TOP_LIMIT)).stream()
                .map(c -> c.withFrequent(c.orderCount() >= minOrders))
                .toList();
    }

    public DashboardSummary summary() {
        long lowStock = inventoryRepository.findAll().stream().filter(i -> i.isLowStock()).count();
        return new DashboardSummary(productRepository.count(), productRepository.findByActiveTrueOrderByNameAsc().size(),
                lowStock, orderRepository.countByStatusNot(OrderStatus.CANCELLED),
                orderRepository.sumRevenue(OrderStatus.CANCELLED), userRepository.count());
    }
}
