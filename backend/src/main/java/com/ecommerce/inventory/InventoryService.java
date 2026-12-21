package com.ecommerce.inventory;

import com.ecommerce.audit.Auditable;
import com.ecommerce.common.PageResponse;
import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.inventory.dto.InventoryResponse;
import com.ecommerce.inventory.dto.StockAdjustmentRequest;
import com.ecommerce.product.Product;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class InventoryService {

    private final InventoryRepository inventoryRepository;
    private final EntityManager entityManager;

    @Transactional(readOnly = true)
    public PageResponse<InventoryResponse> search(String term, boolean lowStock, Pageable pageable) {
        String normalized = term == null || term.isBlank() ? null : term.trim();
        return PageResponse.of(inventoryRepository.search(normalized, lowStock, pageable).map(InventoryResponse::from));
    }

    @Transactional(readOnly = true)
    public InventoryResponse findByProduct(Long productId) {
        return InventoryResponse.from(inventoryRepository.findByProductId(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Inventario del producto", productId)));
    }

    @Transactional
    @Auditable(action = "ADJUST_STOCK", entity = "INVENTORY")
    public InventoryResponse adjust(Long productId, StockAdjustmentRequest req) {
        Inventory inv = lockByProduct(productId);
        int newQuantity = switch (req.type()) {
            case IN -> inv.getQuantity() + req.quantity();
            case OUT -> inv.getQuantity() - req.quantity();
            case SET -> req.quantity();
        };
        if (newQuantity < 0) {
            throw new BusinessException("Existencias insuficientes: disponible " + inv.getQuantity());
        }
        inv.setQuantity(newQuantity);
        if (req.minStock() != null) {
            inv.setMinStock(req.minStock());
        }
        return InventoryResponse.from(inv);
    }

    /** Descuenta existencias por una venta. Debe llamarse dentro de la transacción de la orden. */
    public void decrease(Product product, int quantity) {
        Inventory inv = lockByProduct(product.getId());
        if (inv.getQuantity() < quantity) {
            throw new BusinessException("Stock insuficiente para '" + product.getName() + "': disponible "
                    + inv.getQuantity() + ", solicitado " + quantity);
        }
        inv.setQuantity(inv.getQuantity() - quantity);
    }

    /** Devuelve existencias al cancelar o eliminar una orden. */
    public void increase(Product product, int quantity) {
        Inventory inv = lockByProduct(product.getId());
        inv.setQuantity(inv.getQuantity() + quantity);
    }

    /**
     * Bloqueo pesimista (SELECT ... FOR UPDATE). Se usa refresh y no una consulta con @Lock porque el inventario
     * suele estar ya cargado junto con su producto: refresh relee las existencias una vez obtenido el bloqueo.
     */
    private Inventory lockByProduct(Long productId) {
        Inventory inv = inventoryRepository.findByProductId(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Inventario del producto", productId));
        entityManager.refresh(inv, LockModeType.PESSIMISTIC_WRITE);
        return inv;
    }
}
