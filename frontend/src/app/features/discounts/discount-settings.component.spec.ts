import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DiscountSettings } from '../../core/models';
import { DiscountService } from '../../core/services/api.services';
import { NotificationService } from '../../core/services/notification.service';
import { DiscountSettingsComponent } from './discount-settings.component';

describe('DiscountSettingsComponent', () => {
  const settings: DiscountSettings = {
    rangeStart: '2026-01-01T00:00:00',
    rangeEnd: '2027-12-31T23:59:59',
    rangeDiscountPct: 10,
    randomOrderDiscountPct: 50,
    frequentCustomerDiscountPct: 5,
    frequentCustomerMinOrders: 3,
    enabled: true,
  };

  it('carga la configuración y la guarda con el formato de fecha del backend', () => {
    const update = vi.fn((body: DiscountSettings) => of(body));
    const success = vi.fn();
    TestBed.configureTestingModule({
      imports: [DiscountSettingsComponent],
      providers: [
        { provide: DiscountService, useValue: { settings: () => of(settings), update } },
        { provide: NotificationService, useValue: { success } },
      ],
    });
    const fixture = TestBed.createComponent(DiscountSettingsComponent);
    fixture.detectChanges();
    const c = fixture.componentInstance;

    expect(c.form.getRawValue().rangeStart).toBe('2026-01-01T00:00');
    c.form.patchValue({ rangeDiscountPct: 12 });
    c.save();

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ rangeStart: '2026-01-01T00:00:00', rangeEnd: '2027-12-31T23:59:00', rangeDiscountPct: 12 }),
    );
    expect(success).toHaveBeenCalledWith('Configuración guardada');
  });
});
