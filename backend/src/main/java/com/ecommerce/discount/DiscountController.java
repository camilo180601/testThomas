package com.ecommerce.discount;

import com.ecommerce.discount.dto.DiscountSettingsRequest;
import com.ecommerce.discount.dto.DiscountSettingsResponse;
import com.ecommerce.discount.dto.DiscountStatusResponse;
import com.ecommerce.security.SecurityUtils;
import com.ecommerce.user.UserService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Descuentos")
@RestController
@RequestMapping("/api/discounts")
@RequiredArgsConstructor
public class DiscountController {

    private final DiscountService discountService;
    private final UserService userService;

    @GetMapping("/status")
    public DiscountStatusResponse status() {
        return discountService.status(userService.getByUsername(SecurityUtils.currentUsername()).getId());
    }

    @GetMapping("/settings")
    @PreAuthorize("hasRole('ADMIN')")
    public DiscountSettingsResponse settings() {
        return discountService.findSettings();
    }

    @PutMapping("/settings")
    @PreAuthorize("hasRole('ADMIN')")
    public DiscountSettingsResponse update(@Valid @RequestBody DiscountSettingsRequest request) {
        return discountService.updateSettings(request);
    }
}
