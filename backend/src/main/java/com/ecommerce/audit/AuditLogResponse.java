package com.ecommerce.audit;

import java.time.LocalDateTime;

public record AuditLogResponse(Long id, LocalDateTime eventTime, String username, String action, String entityName,
                               String entityId, String details, boolean success, String ipAddress) {

    public static AuditLogResponse from(AuditLog log) {
        return new AuditLogResponse(log.getId(), log.getEventTime(), log.getUsername(), log.getAction(),
                log.getEntityName(), log.getEntityId(), log.getDetails(), log.isSuccess(), log.getIpAddress());
    }
}
