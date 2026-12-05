package com.ecommerce.report;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

import com.ecommerce.discount.DiscountService;
import com.ecommerce.discount.dto.DiscountSettingsResponse;
import com.ecommerce.inventory.InventoryRepository;
import com.ecommerce.order.OrderItemRepository;
import com.ecommerce.order.OrderRepository;
import com.ecommerce.order.OrderStatus;
import com.ecommerce.product.Product;
import com.ecommerce.product.ProductRepository;
import com.ecommerce.report.dto.TopCustomerResponse;
import com.ecommerce.report.dto.TopProductResponse;
import com.ecommerce.user.UserRepository;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageRequest;

@ExtendWith(MockitoExtension.class)
class ReportServiceTest {

    @Mock
    private ProductRepository productRepository;
    @Mock
    private OrderRepository orderRepository;
    @Mock
    private OrderItemRepository orderItemRepository;
    @Mock
    private InventoryRepository inventoryRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private DiscountService discountService;
    @InjectMocks
    private ReportService service;

    @Test
    void topCustomersMarksFrequentOnes() {
        when(discountService.findSettings()).thenReturn(new DiscountSettingsResponse(1L, null, null, BigDecimal.TEN,
                BigDecimal.TEN, BigDecimal.ONE, 3, true, null, null));
        when(orderRepository.findTopCustomers(OrderStatus.CANCELLED, PageRequest.of(0, 5))).thenReturn(List.of(
                new TopCustomerResponse(1L, "ana", "Ana", "a@x.com", 4L, BigDecimal.TEN),
                new TopCustomerResponse(2L, "carlos", "Carlos", "c@x.com", 2L, BigDecimal.ONE)));

        List<TopCustomerResponse> top = service.topCustomers();

        assertThat(top).extracting(TopCustomerResponse::frequent).containsExactly(true, false);
    }

    @Test
    void topProductsLimitedToFiveExcludingCancelled() {
        var row = new TopProductResponse(1L, "TEC-002", "Mouse", "Tecnología", 8L, BigDecimal.TEN);
        when(orderItemRepository.findTopSelling(eq(OrderStatus.CANCELLED), eq(PageRequest.of(0, 5))))
                .thenReturn(List.of(row));
        assertThat(service.topSellingProducts()).containsExactly(row);
    }

    @Test
    void activeProductsMapped() {
        Product p = new Product();
        p.setId(1L);
        p.setName("Mouse");
        p.setActive(true);
        p.setPrice(BigDecimal.TEN);
        when(productRepository.findByActiveTrueOrderByNameAsc()).thenReturn(List.of(p));
        assertThat(service.activeProducts()).singleElement().satisfies(r -> assertThat(r.name()).isEqualTo("Mouse"));
    }

    @Test
    void summaryAggregatesCounts() {
        when(productRepository.count()).thenReturn(10L);
        when(productRepository.findByActiveTrueOrderByNameAsc()).thenReturn(List.of(new Product()));
        when(inventoryRepository.findAll()).thenReturn(List.of());
        when(orderRepository.countByStatusNot(any())).thenReturn(7L);
        when(orderRepository.sumRevenue(any())).thenReturn(new BigDecimal("1000"));
        when(userRepository.count()).thenReturn(4L);
        var s = service.summary();
        assertThat(s.totalProducts()).isEqualTo(10);
        assertThat(s.activeProducts()).isEqualTo(1);
        assertThat(s.totalOrders()).isEqualTo(7);
        assertThat(s.totalRevenue()).isEqualByComparingTo("1000");
    }
}
