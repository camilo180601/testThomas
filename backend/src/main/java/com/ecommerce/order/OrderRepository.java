package com.ecommerce.order;

import com.ecommerce.report.dto.TopCustomerResponse;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrderRepository extends JpaRepository<Order, Long> {

    long countByCustomerIdAndStatusNot(Long customerId, OrderStatus status);

    long countByStatusNot(OrderStatus status);

    boolean existsByCustomerId(Long customerId);

    @EntityGraph(attributePaths = "customer")
    @Query("""
            select o from Order o
            where (:customerId is null or o.customer.id = :customerId)
              and (:status is null or o.status = :status)
              and (cast(:from as LocalDateTime) is null or o.createdAt >= :from)
              and (cast(:to as LocalDateTime) is null or o.createdAt <= :to)
            """)
    Page<Order> search(@Param("customerId") Long customerId, @Param("status") OrderStatus status,
                       @Param("from") LocalDateTime from, @Param("to") LocalDateTime to, Pageable pageable);

    @Query("""
            select new com.ecommerce.report.dto.TopCustomerResponse(
                u.id, u.username, u.fullName, u.email, count(o), sum(o.total))
            from Order o join o.customer u
            where o.status <> :excluded
            group by u.id, u.username, u.fullName, u.email
            order by count(o) desc, sum(o.total) desc
            """)
    List<TopCustomerResponse> findTopCustomers(@Param("excluded") OrderStatus excluded, Pageable pageable);

    @Query("select coalesce(sum(o.total), 0) from Order o where o.status <> :excluded")
    BigDecimal sumRevenue(@Param("excluded") OrderStatus excluded);
}
