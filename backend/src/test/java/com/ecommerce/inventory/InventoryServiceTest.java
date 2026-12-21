package com.ecommerce.inventory;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.inventory.dto.InventoryResponse;
import com.ecommerce.inventory.dto.StockAdjustmentRequest;
import com.ecommerce.inventory.dto.StockAdjustmentRequest.AdjustmentType;
import com.ecommerce.product.Product;
import jakarta.persistence.EntityManager;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class InventoryServiceTest {

    @Mock
    private InventoryRepository repository;
    @Mock
    private EntityManager entityManager;
    @InjectMocks
    private InventoryService service;

    private Product product;
    private Inventory inventory;

    @BeforeEach
    void setUp() {
        product = new Product();
        product.setId(1L);
        product.setSku("TEC-001");
        product.setName("Portátil");
        inventory = new Inventory();
        inventory.setProduct(product);
        inventory.setQuantity(10);
        inventory.setMinStock(3);
        product.setInventory(inventory);
    }

    @ParameterizedTest
    @CsvSource({"IN, 5, 15", "OUT, 4, 6", "SET, 2, 2", "OUT, 10, 0"})
    void adjustsStock(AdjustmentType type, int qty, int expected) {
        when(repository.findByProductId(1L)).thenReturn(Optional.of(inventory));
        InventoryResponse res = service.adjust(1L, new StockAdjustmentRequest(type, qty, null, "conteo"));
        assertThat(res.quantity()).isEqualTo(expected);
    }

    @Test
    void adjustCanChangeMinStockAndFlagsLowStock() {
        when(repository.findByProductId(1L)).thenReturn(Optional.of(inventory));
        InventoryResponse res = service.adjust(1L, new StockAdjustmentRequest(AdjustmentType.SET, 4, 5, "conteo"));
        assertThat(res.minStock()).isEqualTo(5);
        assertThat(res.lowStock()).isTrue();
    }

    @Test
    void cannotLeaveNegativeStock() {
        when(repository.findByProductId(1L)).thenReturn(Optional.of(inventory));
        assertThatThrownBy(() -> service.adjust(1L, new StockAdjustmentRequest(AdjustmentType.OUT, 11, null, "x")))
                .isInstanceOf(BusinessException.class);
        assertThat(inventory.getQuantity()).isEqualTo(10);
    }

    @Test
    void decreaseFailsWhenInsufficient() {
        when(repository.findByProductId(1L)).thenReturn(Optional.of(inventory));
        assertThatThrownBy(() -> service.decrease(product, 11))
                .isInstanceOf(BusinessException.class).hasMessageContaining("Stock insuficiente");
    }

    @Test
    void decreaseAndIncrease() {
        when(repository.findByProductId(1L)).thenReturn(Optional.of(inventory));
        service.decrease(product, 4);
        assertThat(inventory.getQuantity()).isEqualTo(6);
        service.increase(product, 1);
        assertThat(inventory.getQuantity()).isEqualTo(7);
    }

    @Test
    void missingInventoryThrowsNotFound() {
        when(repository.findByProductId(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.adjust(99L, new StockAdjustmentRequest(AdjustmentType.IN, 1, null, "x")))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
