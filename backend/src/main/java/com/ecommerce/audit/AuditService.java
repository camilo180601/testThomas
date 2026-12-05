package com.ecommerce.audit;

import com.ecommerce.common.PageResponse;
import jakarta.persistence.criteria.Predicate;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuditService {

    private static final int MAX_DETAILS = 2000;

    private final AuditLogRepository repository;
    private final Clock clock;

    /** Se ejecuta en su propia transacción para que el registro persista aunque la operación auditada falle. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void log(String username, String action, String entity, String entityId, String details, boolean success) {
        try {
            AuditLog entry = new AuditLog();
            entry.setEventTime(LocalDateTime.now(clock));
            entry.setUsername(username);
            entry.setAction(action);
            entry.setEntityName(entity);
            entry.setEntityId(entityId);
            entry.setDetails(details != null && details.length() > MAX_DETAILS ? details.substring(0, MAX_DETAILS) : details);
            entry.setSuccess(success);
            entry.setIpAddress(currentIp());
            repository.save(entry);
        } catch (RuntimeException ex) {
            log.error("No fue posible registrar la auditoría {} {}", action, entity, ex);
        }
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> search(String username, String action, String entity, LocalDateTime from,
                                                 LocalDateTime to, Pageable pageable) {
        Specification<AuditLog> spec = (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            if (username != null && !username.isBlank()) {
                p.add(cb.like(cb.lower(root.get("username")), "%" + username.toLowerCase() + "%"));
            }
            if (action != null && !action.isBlank()) {
                p.add(cb.equal(root.get("action"), action.toUpperCase()));
            }
            if (entity != null && !entity.isBlank()) {
                p.add(cb.equal(root.get("entityName"), entity.toUpperCase()));
            }
            if (from != null) {
                p.add(cb.greaterThanOrEqualTo(root.get("eventTime"), from));
            }
            if (to != null) {
                p.add(cb.lessThanOrEqualTo(root.get("eventTime"), to));
            }
            return cb.and(p.toArray(Predicate[]::new));
        };
        return PageResponse.of(repository.findAll(spec, pageable).map(AuditLogResponse::from));
    }

    private String currentIp() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            HttpServletRequest request = attrs.getRequest();
            String forwarded = request.getHeader("X-Forwarded-For");
            return forwarded != null ? forwarded.split(",")[0].trim() : request.getRemoteAddr();
        }
        return null;
    }
}
