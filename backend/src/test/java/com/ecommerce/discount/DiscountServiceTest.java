package com.ecommerce.discount;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.discount.dto.DiscountResult;
import com.ecommerce.discount.dto.DiscountSettingsRequest;
import com.ecommerce.discount.dto.DiscountStatusResponse;
import com.ecommerce.order.OrderRepository;
import com.ecommerce.order.OrderStatus;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class DiscountServiceTest {

    private static final ZoneId ZONE = ZoneId.of("America/Bogota");
    private static final LocalDateTime START = LocalDateTime.of(2025, 5, 1, 0, 0);
    private static final LocalDateTime END = LocalDateTime.of(2025, 5, 31, 23, 59);
    private static final LocalDateTime INSIDE = LocalDateTime.of(2025, 5, 15, 12, 0);
    private static final BigDecimal SUBTOTAL = new BigDecimal("200000.00");
    private static final Long CUSTOMER = 7L;

    @Mock
    private DiscountSettingsRepository settingsRepository;
    @Mock
    private OrderRepository orderRepository;

    private DiscountService service;
    private DiscountSettings settings;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(INSIDE.atZone(ZONE).toInstant(), ZONE);
        service = new DiscountService(settingsRepository, orderRepository, clock);
        settings = new DiscountSettings();
        settings.setRangeStart(START);
        settings.setRangeEnd(END);
        settings.setRangeDiscountPct(new BigDecimal("10"));
        settings.setRandomOrderDiscountPct(new BigDecimal("50"));
        settings.setFrequentCustomerDiscountPct(new BigDecimal("5"));
        settings.setFrequentCustomerMinOrders(3);
        settings.setEnabled(true);
        lenient().when(settingsRepository.findFirstByOrderByIdAsc()).thenReturn(Optional.of(settings));
    }

    private void customerOrders(long count) {
        when(orderRepository.countByCustomerIdAndStatusNot(CUSTOMER, OrderStatus.CANCELLED)).thenReturn(count);
    }

    @Test
    @DisplayName("Orden normal dentro del rango: 10%")
    void normalOrderInsideRange() {
        customerOrders(0);
        DiscountResult r = service.calculate(SUBTOTAL, false, CUSTOMER, INSIDE);
        assertThat(r.percentage()).isEqualByComparingTo("10");
        assertThat(r.amount()).isEqualByComparingTo("20000.00");
        assertThat(r.appliedDiscounts()).containsExactly("RANGO_FECHAS 10%");
    }

    @Test
    @DisplayName("Pedido aleatorio dentro del rango: 50%")
    void randomOrderInsideRange() {
        customerOrders(1);
        DiscountResult r = service.calculate(SUBTOTAL, true, CUSTOMER, INSIDE);
        assertThat(r.percentage()).isEqualByComparingTo("50");
        assertThat(r.amount()).isEqualByComparingTo("100000.00");
        assertThat(r.appliedDiscounts()).containsExactly("PEDIDO_ALEATORIO 50%");
    }

    @Test
    @DisplayName("Cliente frecuente suma 5% adicional al descuento de rango")
    void frequentCustomerNormalOrder() {
        customerOrders(3);
        DiscountResult r = service.calculate(SUBTOTAL, false, CUSTOMER, INSIDE);
        assertThat(r.percentage()).isEqualByComparingTo("15");
        assertThat(r.amount()).isEqualByComparingTo("30000.00");
        assertThat(r.appliedDiscounts()).containsExactly("RANGO_FECHAS 10%", "CLIENTE_FRECUENTE 5%");
    }

    @Test
    @DisplayName("Cliente frecuente con pedido aleatorio: 55%")
    void frequentCustomerRandomOrder() {
        customerOrders(10);
        DiscountResult r = service.calculate(SUBTOTAL, true, CUSTOMER, INSIDE);
        assertThat(r.percentage()).isEqualByComparingTo("55");
        assertThat(r.amount()).isEqualByComparingTo("110000.00");
    }

    @Test
    @DisplayName("Fuera del rango no aplica ningún descuento, ni siquiera el de cliente frecuente o aleatorio")
    void outsideRangeNoDiscount() {
        DiscountResult r = service.calculate(SUBTOTAL, true, CUSTOMER, END.plusMinutes(1));
        assertThat(r.percentage()).isEqualByComparingTo("0");
        assertThat(r.amount()).isEqualByComparingTo("0");
        assertThat(r.appliedDiscounts()).isEmpty();
        verify(orderRepository, never()).countByCustomerIdAndStatusNot(any(), any());
    }

    @Test
    @DisplayName("Los extremos del rango son inclusivos")
    void rangeBoundsAreInclusive() {
        customerOrders(0);
        assertThat(service.calculate(SUBTOTAL, false, CUSTOMER, START).percentage()).isEqualByComparingTo("10");
        assertThat(service.calculate(SUBTOTAL, false, CUSTOMER, END).percentage()).isEqualByComparingTo("10");
        assertThat(service.calculate(SUBTOTAL, false, CUSTOMER, START.minusSeconds(1)).percentage())
                .isEqualByComparingTo("0");
    }

    @Test
    @DisplayName("Con la promoción deshabilitada no hay descuento")
    void disabledPromotion() {
        settings.setEnabled(false);
        assertThat(service.calculate(SUBTOTAL, false, CUSTOMER, INSIDE).amount()).isEqualByComparingTo("0");
    }

    @Test
    @DisplayName("El porcentaje total nunca supera el 100%")
    void percentageCappedAt100() {
        settings.setRandomOrderDiscountPct(new BigDecimal("98"));
        customerOrders(5);
        DiscountResult r = service.calculate(SUBTOTAL, true, CUSTOMER, INSIDE);
        assertThat(r.percentage()).isEqualByComparingTo("100");
        assertThat(r.amount()).isEqualByComparingTo(SUBTOTAL);
    }

    @Test
    @DisplayName("El monto se redondea a 2 decimales (HALF_UP)")
    void roundsAmount() {
        customerOrders(0);
        DiscountResult r = service.calculate(new BigDecimal("99.99"), false, CUSTOMER, INSIDE);
        assertThat(r.amount()).isEqualByComparingTo("10.00");
    }

    @Test
    @DisplayName("Estado de la promoción para un cliente frecuente")
    void statusForFrequentCustomer() {
        customerOrders(4);
        DiscountStatusResponse s = service.status(CUSTOMER);
        assertThat(s.promotionActive()).isTrue();
        assertThat(s.frequentCustomer()).isTrue();
        assertThat(s.normalOrderPct()).isEqualByComparingTo("15");
        assertThat(s.randomOrderPct()).isEqualByComparingTo("55");
    }

    @Test
    @DisplayName("No permite guardar un rango con fecha final anterior a la inicial")
    void rejectsInvalidRange() {
        var req = new DiscountSettingsRequest(END, START, BigDecimal.TEN, BigDecimal.valueOf(50), BigDecimal.ONE, 3, true);
        assertThatThrownBy(() -> service.updateSettings(req)).isInstanceOf(BusinessException.class);
        verify(settingsRepository, never()).save(any());
    }

    @Test
    @DisplayName("Actualiza la configuración de descuentos")
    void updatesSettings() {
        when(settingsRepository.save(eq(settings))).thenReturn(settings);
        var req = new DiscountSettingsRequest(START, END.plusDays(10), new BigDecimal("12"), new BigDecimal("40"),
                new BigDecimal("7"), 2, true);
        var res = service.updateSettings(req);
        assertThat(res.rangeDiscountPct()).isEqualByComparingTo("12");
        assertThat(res.frequentCustomerMinOrders()).isEqualTo(2);
        assertThat(res.rangeEnd()).isEqualTo(END.plusDays(10));
    }
}
