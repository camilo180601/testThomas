package com.ecommerce.audit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ecommerce.TestSecurity;
import com.ecommerce.user.dto.RegisterRequest;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.Signature;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tools.jackson.databind.json.JsonMapper;

@ExtendWith(MockitoExtension.class)
class AuditAspectTest {

    @Mock
    private AuditService auditService;
    @Mock
    private JoinPoint joinPoint;
    @Mock
    private Signature signature;
    @Mock
    private Auditable auditable;

    private AuditAspect aspect;

    record Created(Long id) {
    }

    @BeforeEach
    void setUp() {
        aspect = new AuditAspect(auditService, JsonMapper.builder().build());
        when(joinPoint.getSignature()).thenReturn(signature);
        when(signature.getName()).thenReturn("operacion");
        when(auditable.action()).thenReturn("CREATE");
        when(auditable.entity()).thenReturn("ORDER");
    }

    @AfterEach
    void tearDown() {
        TestSecurity.clear();
    }

    @Test
    void logsSuccessWithIdFromResultAndCurrentUser() {
        TestSecurity.loginAs("ana", "CUSTOMER");
        when(joinPoint.getArgs()).thenReturn(new Object[] {"x"});

        aspect.afterSuccess(joinPoint, auditable, new Created(42L));

        verify(auditService).log(eq("ana"), eq("CREATE"), eq("ORDER"), eq("42"), anyString(), eq(true));
    }

    @Test
    void masksPasswordsInDetails() {
        when(joinPoint.getArgs()).thenReturn(new Object[] {
            new RegisterRequest("nuevo", "n@x.com", "SuperSecreta1", "Nuevo")});

        aspect.afterSuccess(joinPoint, auditable, null);

        ArgumentCaptor<String> details = ArgumentCaptor.forClass(String.class);
        verify(auditService).log(eq("system"), eq("CREATE"), eq("ORDER"), isNull(), details.capture(), eq(true));
        assertThat(details.getValue()).contains("\"password\":\"***\"").doesNotContain("SuperSecreta1");
    }

    @Test
    void logsFailureWithIdArgumentAndErrorMessage() {
        TestSecurity.loginAs("admin", "ADMIN");
        when(joinPoint.getArgs()).thenReturn(new Object[] {7L, "otro"});

        aspect.afterFailure(joinPoint, auditable, new IllegalStateException("sin stock"));

        ArgumentCaptor<String> details = ArgumentCaptor.forClass(String.class);
        verify(auditService).log(eq("admin"), eq("CREATE"), eq("ORDER"), eq("7"), details.capture(), eq(false));
        assertThat(details.getValue()).contains("operacion").contains("error: sin stock");
    }
}
