package com.ecommerce.user;

import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByUsernameIgnoreCase(String username);

    boolean existsByUsernameIgnoreCase(String username);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

    @Query("""
            select u from User u
            where (:role is null or u.role = :role)
              and (:term is null
                   or lower(u.username) like lower(concat('%', cast(:term as string), '%'))
                   or lower(u.fullName) like lower(concat('%', cast(:term as string), '%'))
                   or lower(u.email) like lower(concat('%', cast(:term as string), '%')))
            """)
    Page<User> search(@Param("term") String term, @Param("role") Role role, Pageable pageable);
}
