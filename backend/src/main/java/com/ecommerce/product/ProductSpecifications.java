package com.ecommerce.product;

import com.ecommerce.product.dto.ProductSearchCriteria;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.jpa.domain.Specification;

/** Construye dinámicamente los filtros de búsqueda de productos (cada criterio es opcional y se combinan con AND). */
public final class ProductSpecifications {

    private ProductSpecifications() {
    }

    public static Specification<Product> fromCriteria(ProductSearchCriteria c) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (hasText(c.q())) {
                String like = "%" + c.q().trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), like),
                        cb.like(cb.lower(root.get("sku")), like),
                        cb.like(cb.lower(root.get("category")), like),
                        cb.like(cb.lower(root.get("description")), like)));
            }
            if (hasText(c.name())) {
                predicates.add(cb.like(cb.lower(root.get("name")), "%" + c.name().trim().toLowerCase() + "%"));
            }
            if (hasText(c.sku())) {
                predicates.add(cb.equal(cb.lower(root.get("sku")), c.sku().trim().toLowerCase()));
            }
            if (hasText(c.category())) {
                predicates.add(cb.equal(cb.lower(root.get("category")), c.category().trim().toLowerCase()));
            }
            if (c.minPrice() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("price"), c.minPrice()));
            }
            if (c.maxPrice() != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("price"), c.maxPrice()));
            }
            if (c.active() != null) {
                predicates.add(cb.equal(root.get("active"), c.active()));
            }
            if (Boolean.TRUE.equals(c.inStock())) {
                Join<Object, Object> inv = root.join("inventory", JoinType.INNER);
                predicates.add(cb.greaterThan(inv.get("quantity"), 0));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static boolean hasText(String s) {
        return s != null && !s.isBlank();
    }
}
