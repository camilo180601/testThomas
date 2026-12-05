package com.ecommerce.discount;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DiscountSettingsRepository extends JpaRepository<DiscountSettings, Long> {

    Optional<DiscountSettings> findFirstByOrderByIdAsc();
}
