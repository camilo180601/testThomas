package com.ecommerce.audit;

import com.ecommerce.security.SecurityUtils;
import tools.jackson.databind.ObjectMapper;
import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.annotation.AfterReturning;
import org.aspectj.lang.annotation.AfterThrowing;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;

/** Intercepta los métodos anotados con {@link Auditable} y registra éxito o fallo en la bitácora. */
@Aspect
@Component
@RequiredArgsConstructor
public class AuditAspect {

    private static final Pattern PASSWORD = Pattern.compile("(\"password\"\\s*:\\s*)\"[^\"]*\"");

    private final AuditService auditService;
    private final ObjectMapper objectMapper;

    @AfterReturning(pointcut = "@annotation(auditable)", returning = "result")
    public void afterSuccess(JoinPoint jp, Auditable auditable, Object result) {
        String entityId = extractId(result);
        if (entityId == null) {
            entityId = firstIdArgument(jp.getArgs());
        }
        auditService.log(SecurityUtils.currentUsername(), auditable.action(), auditable.entity(), entityId,
                describe(jp), true);
    }

    @AfterThrowing(pointcut = "@annotation(auditable)", throwing = "ex")
    public void afterFailure(JoinPoint jp, Auditable auditable, Throwable ex) {
        auditService.log(SecurityUtils.currentUsername(), auditable.action(), auditable.entity(),
                firstIdArgument(jp.getArgs()), describe(jp) + " | error: " + ex.getMessage(), false);
    }

    private String describe(JoinPoint jp) {
        String args;
        try {
            args = objectMapper.writeValueAsString(jp.getArgs());
        } catch (Exception e) {
            args = Arrays.toString(jp.getArgs());
        }
        return jp.getSignature().getName() + " " + PASSWORD.matcher(args).replaceAll("$1\"***\"");
    }

    private static String firstIdArgument(Object[] args) {
        return Arrays.stream(args).filter(Long.class::isInstance).findFirst().map(String::valueOf).orElse(null);
    }

    private static String extractId(Object result) {
        if (result == null) {
            return null;
        }
        for (String name : new String[] {"id", "getId"}) {
            try {
                Method m = result.getClass().getMethod(name);
                Object value = m.invoke(result);
                return value != null ? value.toString() : null;
            } catch (ReflectiveOperationException ignored) {
                // se intenta con el siguiente nombre de accesor
            }
        }
        return null;
    }
}
