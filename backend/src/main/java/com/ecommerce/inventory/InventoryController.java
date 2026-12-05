package com.ecommerce.inventory;

import com.ecommerce.common.PageResponse;
import com.ecommerce.inventory.dto.InventoryResponse;
import com.ecommerce.inventory.dto.StockAdjustmentRequest;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Inventarios")
@RestController
@RequestMapping("/api/inventory")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class InventoryController {

    private final InventoryService inventoryService;

    @GetMapping
    public PageResponse<InventoryResponse> search(@RequestParam(required = false) String search,
                                                  @RequestParam(defaultValue = "false") boolean lowStock,
                                                  @PageableDefault(size = 10, sort = "product.name") Pageable pageable) {
        return inventoryService.search(search, lowStock, pageable);
    }

    @GetMapping("/product/{productId}")
    public InventoryResponse findByProduct(@PathVariable Long productId) {
        return inventoryService.findByProduct(productId);
    }

    @PostMapping("/product/{productId}/adjust")
    public InventoryResponse adjust(@PathVariable Long productId, @Valid @RequestBody StockAdjustmentRequest request) {
        return inventoryService.adjust(productId, request);
    }
}
