import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { DiscountStatus, Order, Product } from '../../core/models';
import { DiscountService, OrderService, ProductService, UserService } from '../../core/services/api.services';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { OrderCreateComponent } from './order-create.component';

const product = (id: number, price: number, stock: number): Product =>
  ({ id, sku: `SKU-${id}`, name: `P${id}`, category: 'X', price, stock, active: true, minStock: 0, lowStock: false });

const status: DiscountStatus = {
  promotionActive: true,
  rangeStart: '2026-01-01T00:00:00',
  rangeEnd: '2027-01-01T00:00:00',
  frequentCustomer: false,
  customerOrders: 0,
  frequentCustomerMinOrders: 3,
  normalOrderPct: 10,
  randomOrderPct: 50,
};

const select = (p: Product) => ({ option: { value: p } }) as MatAutocompleteSelectedEvent;

describe('OrderCreateComponent', () => {
  const order = { id: 99 } as Order;
  let orders: { create: ReturnType<typeof vi.fn>; createRandom: ReturnType<typeof vi.fn> };
  let dialog: { open: ReturnType<typeof vi.fn> };
  let router: { navigate: ReturnType<typeof vi.fn> };
  let notify: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };

  function create(isAdmin = false): OrderCreateComponent {
    orders = { create: vi.fn(() => of(order)), createRandom: vi.fn(() => of(order)) };
    dialog = { open: vi.fn(() => ({ afterClosed: () => of(true) })) };
    router = { navigate: vi.fn() };
    notify = { success: vi.fn(), error: vi.fn() };
    TestBed.configureTestingModule({
      imports: [OrderCreateComponent],
      providers: [
        { provide: ProductService, useValue: { search: vi.fn(() => of({ content: [product(1, 1000, 5)] })) } },
        { provide: DiscountService, useValue: { status: () => of(status) } },
        { provide: OrderService, useValue: orders },
        { provide: UserService, useValue: { search: vi.fn(() => of({ content: [] })) } },
        { provide: AuthService, useValue: { isAdmin: signal(isAdmin), user: signal({ username: 'ana' }) } },
        { provide: MatDialog, useValue: dialog },
        { provide: Router, useValue: router },
        { provide: NotificationService, useValue: notify },
      ],
    });
    const fixture = TestBed.createComponent(OrderCreateComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('agrega productos al carrito sin superar el stock', () => {
    const c = create();
    const p = product(1, 1000, 2);
    c.add(select(p));
    c.add(select(p));
    c.add(select(p));
    expect(c.cart()).toEqual([{ product: p, quantity: 2 }]);
  });

  it('ajusta la cantidad entre 1 y el stock disponible', () => {
    const c = create();
    c.add(select(product(1, 1000, 4)));
    c.setQty(0, 10);
    expect(c.cart()[0].quantity).toBe(4);
    c.setQty(0, 0);
    expect(c.cart()[0].quantity).toBe(1);
  });

  it('calcula subtotal y descuento estimado con la promoción vigente', () => {
    const c = create();
    c.add(select(product(1, 1000, 10)));
    c.add(select(product(2, 2500, 10)));
    c.setQty(0, 3);
    expect(c.subtotal()).toBe(5500);
    expect(c.estimatedDiscount()).toBe(550);
    expect(c.showPreview()).toBe(true);
    c.remove(0);
    expect(c.subtotal()).toBe(2500);
  });

  it('registra la orden con los ítems del carrito y muestra el detalle', () => {
    const c = create();
    c.add(select(product(7, 1000, 10)));
    c.setQty(0, 2);
    c.submit();
    expect(orders.create).toHaveBeenCalledWith({ customerId: null, items: [{ productId: 7, quantity: 2 }] });
    expect(notify.success).toHaveBeenCalledWith('Orden #99 registrada');
    expect(router.navigate).toHaveBeenCalledWith(['/orders']);
  });

  it('genera un pedido aleatorio tras confirmar', () => {
    const c = create();
    c.random();
    expect(orders.createRandom).toHaveBeenCalledWith(null);
    expect(dialog.open).toHaveBeenCalledTimes(2);
  });

  it('el administrador carga la lista de clientes', () => {
    create(true);
    expect(TestBed.inject(UserService).search).toHaveBeenCalledWith('', 'CUSTOMER', expect.any(Object));
  });
});
