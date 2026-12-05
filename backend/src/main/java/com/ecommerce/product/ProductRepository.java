package com.ecommerce.product;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface ProductRepository extends JpaRepository<Product, Long>, JpaSpecificationExecutor<Product> {

    boolean existsBySkuIgnoreCase(String sku);

    boolean existsBySkuIgnoreCaseAndIdNot(String sku, Long id);

    List<Product> findByActiveTrueOrderByNameAsc();

    @Query("select p from Product p join p.inventory i where p.active = true and i.quantity > 0")
    List<Product> findAvailableForSale();

    @Query("select distinct p.category from Product p order by p.category")
    List<String> findCategories();
}
