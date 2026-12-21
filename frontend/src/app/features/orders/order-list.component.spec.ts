import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Order, OrderStatus } from '../../core/models';
import { OrderService } from '../../core/services/api.services';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { OrderListComponent } from './order-list.component';

describe('OrderListComponent', () => {
  let updateStatus: ReturnType<typeof vi.fn>;

  function openMenu(status: OrderStatus, nextStatuses: OrderStatus[]): string[] {
    const order = { id: 7, status, nextStatuses, items: [], appliedDiscounts: [] } as unknown as Order;
    updateStatus = vi.fn(() => of(order));
    TestBed.configureTestingModule({
      imports: [OrderListComponent],
      providers: [
        provideRouter([]),
        { provide: OrderService, useValue: { search: () => of({ content: [order], totalElements: 1 }), updateStatus } },
        { provide: AuthService, useValue: { isAdmin: signal(true) } },
        { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(true) }) } },
        { provide: NotificationService, useValue: { success: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(OrderListComponent);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button[aria-label="Acciones"]').click();
    fixture.detectChanges();
    return items().map((b) => b.textContent!.trim());
  }

  const items = () => [...document.querySelectorAll<HTMLButtonElement>('button[mat-menu-item]')];

  it('ofrece solo las transiciones que permite el backend y aplica la elegida', () => {
    const options = openMenu('PENDING', ['PAID', 'CANCELLED']);
    expect(options.slice(0, 2)).toEqual(['Marcar como Pagada', 'Marcar como Cancelada']);
    expect(options).toHaveLength(3); // más "Eliminar"
    items()[0].click();
    expect(updateStatus).toHaveBeenCalledWith(7, 'PAID');
  });

  it('no ofrece cambios de estado en una orden final', () => {
    const options = openMenu('DELIVERED', []);
    expect(options.some((o) => o.startsWith('Marcar como'))).toBe(false);
  });
});
