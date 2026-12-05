package com.ecommerce.report;

import com.ecommerce.product.dto.ProductResponse;
import com.ecommerce.report.dto.DashboardSummary;
import com.ecommerce.report.dto.TopCustomerResponse;
import com.ecommerce.report.dto.TopProductResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Reportes")
@RestController
@RequestMapping("/api/reports")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class ReportController {

    private final ReportService reportService;

    @GetMapping("/active-products")
    public List<ProductResponse> activeProducts() {
        return reportService.activeProducts();
    }

    @GetMapping("/top-products")
    public List<TopProductResponse> topProducts() {
        return reportService.topSellingProducts();
    }

    @GetMapping("/top-customers")
    public List<TopCustomerResponse> topCustomers() {
        return reportService.topCustomers();
    }

    @GetMapping("/summary")
    public DashboardSummary summary() {
        return reportService.summary();
    }
}
