package com.ecommerce.discount;

import com.ecommerce.audit.Auditable;
import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.discount.dto.DiscountResult;
import com.ecommerce.discount.dto.DiscountSettingsRequest;
import com.ecommerce.discount.dto.DiscountSettingsResponse;
import com.ecommerce.discount.dto.DiscountStatusResponse;
import com.ecommerce.order.OrderRepository;
import com.ecommerce.order.OrderStatus;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Reglas de descuento (casos especiales de la prueba):
 * <ol>
 *   <li>Toda orden registrada dentro del rango parametrizado obtiene el descuento de rango (10%).</li>
 *   <li>Si la orden es un pedido aleatorio obtiene el descuento de pedido aleatorio (50%) en lugar del de rango.</li>
 *   <li>Si el cliente es frecuente se suma un descuento adicional (5%).</li>
 * </ol>
 * Ningún descuento aplica si la orden queda registrada fuera del rango de fechas definido.
 */
@Service
@RequiredArgsConstructor
public class DiscountService {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private final DiscountSettingsRepository settingsRepository;
    private final OrderRepository orderRepository;
    private final Clock clock;

    @Transactional(readOnly = true)
    public DiscountResult calculate(BigDecimal subtotal, boolean randomOrder, Long customerId, LocalDateTime orderTime) {
        DiscountSettings settings = getSettings();
        if (!settings.isWithinRange(orderTime)) {
            return DiscountResult.none();
        }
        List<String> applied = new ArrayList<>();
        BigDecimal pct;
        if (randomOrder) {
            pct = settings.getRandomOrderDiscountPct();
            applied.add("PEDIDO_ALEATORIO " + pct.stripTrailingZeros().toPlainString() + "%");
        } else {
            pct = settings.getRangeDiscountPct();
            applied.add("RANGO_FECHAS " + pct.stripTrailingZeros().toPlainString() + "%");
        }
        if (isFrequentCustomer(customerId, settings)) {
            BigDecimal extra = settings.getFrequentCustomerDiscountPct();
            pct = pct.add(extra);
            applied.add("CLIENTE_FRECUENTE " + extra.stripTrailingZeros().toPlainString() + "%");
        }
        pct = pct.min(HUNDRED);
        BigDecimal amount = subtotal.multiply(pct).divide(HUNDRED, 2, RoundingMode.HALF_UP);
        return new DiscountResult(pct, amount, applied);
    }

    @Transactional(readOnly = true)
    public DiscountStatusResponse status(Long customerId) {
        DiscountSettings s = getSettings();
        boolean active = s.isWithinRange(LocalDateTime.now(clock));
        long orders = orderRepository.countByCustomerIdAndStatusNot(customerId, OrderStatus.CANCELLED);
        boolean frequent = orders >= s.getFrequentCustomerMinOrders();
        BigDecimal extra = frequent ? s.getFrequentCustomerDiscountPct() : BigDecimal.ZERO;
        BigDecimal normal = active ? s.getRangeDiscountPct().add(extra).min(HUNDRED) : BigDecimal.ZERO;
        BigDecimal random = active ? s.getRandomOrderDiscountPct().add(extra).min(HUNDRED) : BigDecimal.ZERO;
        return new DiscountStatusResponse(active, s.getRangeStart(), s.getRangeEnd(), frequent, orders,
                s.getFrequentCustomerMinOrders(), normal, random);
    }

    @Transactional(readOnly = true)
    public DiscountSettingsResponse findSettings() {
        return DiscountSettingsResponse.from(getSettings());
    }

    @Transactional
    @Auditable(action = "UPDATE", entity = "DISCOUNT_SETTINGS")
    public DiscountSettingsResponse updateSettings(DiscountSettingsRequest req) {
        if (!req.rangeEnd().isAfter(req.rangeStart())) {
            throw new BusinessException("La fecha final del rango debe ser posterior a la inicial");
        }
        DiscountSettings s = settingsRepository.findFirstByOrderByIdAsc().orElseGet(DiscountSettings::new);
        s.setRangeStart(req.rangeStart());
        s.setRangeEnd(req.rangeEnd());
        s.setRangeDiscountPct(req.rangeDiscountPct());
        s.setRandomOrderDiscountPct(req.randomOrderDiscountPct());
        s.setFrequentCustomerDiscountPct(req.frequentCustomerDiscountPct());
        s.setFrequentCustomerMinOrders(req.frequentCustomerMinOrders());
        s.setEnabled(req.enabled());
        return DiscountSettingsResponse.from(settingsRepository.save(s));
    }

    public boolean isFrequentCustomer(Long customerId, DiscountSettings settings) {
        return orderRepository.countByCustomerIdAndStatusNot(customerId, OrderStatus.CANCELLED)
                >= settings.getFrequentCustomerMinOrders();
    }

    DiscountSettings getSettings() {
        return settingsRepository.findFirstByOrderByIdAsc()
                .orElseThrow(() -> new BusinessException("No existe configuración de descuentos"));
    }
}
