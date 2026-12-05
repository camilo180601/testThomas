package com.ecommerce.product;

import com.ecommerce.audit.Auditable;
import com.ecommerce.common.PageResponse;
import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.inventory.Inventory;
import com.ecommerce.order.OrderItemRepository;
import com.ecommerce.product.dto.ProductRequest;
import com.ecommerce.product.dto.ProductResponse;
import com.ecommerce.product.dto.ProductSearchCriteria;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository productRepository;
    private final OrderItemRepository orderItemRepository;

    @Transactional(readOnly = true)
    public PageResponse<ProductResponse> search(ProductSearchCriteria criteria, Pageable pageable) {
        return PageResponse.of(productRepository.findAll(ProductSpecifications.fromCriteria(criteria), pageable)
                .map(ProductResponse::from));
    }

    @Transactional(readOnly = true)
    public ProductResponse findById(Long id) {
        return ProductResponse.from(getEntity(id));
    }

    @Transactional(readOnly = true)
    public List<String> categories() {
        return productRepository.findCategories();
    }

    @Transactional
    @Auditable(action = "CREATE", entity = "PRODUCT")
    public ProductResponse create(ProductRequest req) {
        if (productRepository.existsBySkuIgnoreCase(req.sku())) {
            throw new BusinessException("Ya existe un producto con el SKU " + req.sku(), HttpStatus.CONFLICT);
        }
        Product product = new Product();
        apply(product, req);
        Inventory inventory = new Inventory();
        inventory.setProduct(product);
        inventory.setQuantity(req.initialStock() == null ? 0 : req.initialStock());
        inventory.setMinStock(req.minStock() == null ? 0 : req.minStock());
        product.setInventory(inventory);
        return ProductResponse.from(productRepository.save(product));
    }

    @Transactional
    @Auditable(action = "UPDATE", entity = "PRODUCT")
    public ProductResponse update(Long id, ProductRequest req) {
        Product product = getEntity(id);
        if (productRepository.existsBySkuIgnoreCaseAndIdNot(req.sku(), id)) {
            throw new BusinessException("Ya existe un producto con el SKU " + req.sku(), HttpStatus.CONFLICT);
        }
        apply(product, req);
        if (req.minStock() != null && product.getInventory() != null) {
            product.getInventory().setMinStock(req.minStock());
        }
        return ProductResponse.from(product);
    }

    @Transactional
    @Auditable(action = "UPDATE_STATUS", entity = "PRODUCT")
    public ProductResponse setActive(Long id, boolean active) {
        Product product = getEntity(id);
        product.setActive(active);
        return ProductResponse.from(product);
    }

    /** Un producto con ventas no se borra físicamente para no perder el histórico: debe desactivarse. */
    @Transactional
    @Auditable(action = "DELETE", entity = "PRODUCT")
    public void delete(Long id) {
        Product product = getEntity(id);
        if (orderItemRepository.existsByProductId(id)) {
            throw new BusinessException("El producto tiene ventas registradas; desactívelo en lugar de eliminarlo",
                    HttpStatus.CONFLICT);
        }
        productRepository.delete(product);
    }

    public Product getEntity(Long id) {
        return productRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Producto", id));
    }

    private static void apply(Product product, ProductRequest req) {
        product.setSku(req.sku().trim().toUpperCase());
        product.setName(req.name().trim());
        product.setDescription(req.description());
        product.setCategory(req.category().trim());
        product.setPrice(req.price());
        product.setActive(req.active() == null || req.active());
    }
}
