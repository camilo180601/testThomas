package com.ecommerce.inventory;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InventoryRepository extends JpaRepository<Inventory, Long> {

    Optional<Inventory> findByProductId(Long productId);

    /** Bloqueo pesimista para descontar existencias sin condiciones de carrera entre órdenes concurrentes. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Inventory i where i.product.id = :productId")
    Optional<Inventory> findByProductIdForUpdate(@Param("productId") Long productId);

    @Query(value = """
            select i from Inventory i join fetch i.product p
            where (:term is null
                   or lower(p.name) like lower(concat('%', cast(:term as string), '%'))
                   or lower(p.sku) like lower(concat('%', cast(:term as string), '%')))
              and (:lowStock = false or i.quantity <= i.minStock)
            """, countQuery = """
            select count(i) from Inventory i join i.product p
            where (:term is null
                   or lower(p.name) like lower(concat('%', cast(:term as string), '%'))
                   or lower(p.sku) like lower(concat('%', cast(:term as string), '%')))
              and (:lowStock = false or i.quantity <= i.minStock)
            """)
    Page<Inventory> search(@Param("term") String term, @Param("lowStock") boolean lowStock, Pageable pageable);
}
