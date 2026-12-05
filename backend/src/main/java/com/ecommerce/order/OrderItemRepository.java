package com.ecommerce.order;

import com.ecommerce.report.dto.TopProductResponse;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    boolean existsByProductId(Long productId);

    @Query("""
            select new com.ecommerce.report.dto.TopProductResponse(
                p.id, p.sku, p.name, p.category, sum(i.quantity), sum(i.lineTotal))
            from OrderItem i join i.product p join i.order o
            where o.status <> :excluded
            group by p.id, p.sku, p.name, p.category
            order by sum(i.quantity) desc, sum(i.lineTotal) desc
            """)
    List<TopProductResponse> findTopSelling(@Param("excluded") OrderStatus excluded, Pageable pageable);
}
