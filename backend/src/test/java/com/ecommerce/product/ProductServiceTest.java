package com.ecommerce.product;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.order.OrderItemRepository;
import com.ecommerce.product.dto.ProductRequest;
import com.ecommerce.product.dto.ProductResponse;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {

    @Mock
    private ProductRepository productRepository;
    @Mock
    private OrderItemRepository orderItemRepository;
    @InjectMocks
    private ProductService service;

    private static ProductRequest request(String sku) {
        return new ProductRequest(sku, " Mouse ", "desc", "Tecnología", new BigDecimal("89000"), null, 25, 5);
    }

    @Test
    void createsProductWithInventoryAndNormalizedSku() {
        when(productRepository.existsBySkuIgnoreCase("tec-099")).thenReturn(false);
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

        ProductResponse res = service.create(request("tec-099"));

        assertThat(res.sku()).isEqualTo("TEC-099");
        assertThat(res.name()).isEqualTo("Mouse");
        assertThat(res.active()).isTrue();
        assertThat(res.stock()).isEqualTo(25);
        assertThat(res.minStock()).isEqualTo(5);
        assertThat(res.lowStock()).isFalse();
    }

    @Test
    void rejectsDuplicatedSku() {
        when(productRepository.existsBySkuIgnoreCase("TEC-001")).thenReturn(true);
        assertThatThrownBy(() -> service.create(request("TEC-001"))).isInstanceOf(BusinessException.class);
        verify(productRepository, never()).save(any());
    }

    @Test
    void updateRejectsSkuOfAnotherProduct() {
        Product p = new Product();
        p.setId(1L);
        when(productRepository.findById(1L)).thenReturn(Optional.of(p));
        when(productRepository.existsBySkuIgnoreCaseAndIdNot("TEC-002", 1L)).thenReturn(true);
        assertThatThrownBy(() -> service.update(1L, request("TEC-002"))).isInstanceOf(BusinessException.class);
    }

    @Test
    void cannotDeleteProductWithSales() {
        Product p = new Product();
        p.setId(1L);
        when(productRepository.findById(1L)).thenReturn(Optional.of(p));
        when(orderItemRepository.existsByProductId(1L)).thenReturn(true);
        assertThatThrownBy(() -> service.delete(1L)).isInstanceOf(BusinessException.class);
        verify(productRepository, never()).delete(any(Product.class));
    }

    @Test
    void deletesProductWithoutSales() {
        Product p = new Product();
        p.setId(1L);
        when(productRepository.findById(1L)).thenReturn(Optional.of(p));
        when(orderItemRepository.existsByProductId(1L)).thenReturn(false);
        service.delete(1L);
        verify(productRepository).delete(p);
    }

    @Test
    void togglesActive() {
        Product p = new Product();
        p.setId(1L);
        p.setActive(true);
        p.setPrice(BigDecimal.TEN);
        when(productRepository.findById(1L)).thenReturn(Optional.of(p));
        assertThat(service.setActive(1L, false).active()).isFalse();
    }

    @Test
    void notFound() {
        when(productRepository.findById(9L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.findById(9L)).isInstanceOf(ResourceNotFoundException.class);
    }
}
