import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { debounceTime, filter, finalize, map, startWith, switchMap } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { DiscountStatus, Order, Product, User } from '../../core/models';
import { DiscountService, OrderService, ProductService, UserService } from '../../core/services/api.services';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { confirm } from '../../shared/confirm-dialog.component';
import { OrderDetailDialogComponent } from './order-detail-dialog.component';

export interface CartLine {
  product: Product;
  quantity: number;
}

/** Subtotal del carrito: suma de precio por cantidad. */
export function cartSubtotal(lines: CartLine[]): number {
  return lines.reduce((acc, l) => acc + l.product.price * l.quantity, 0);
}

@Component({
  selector: 'app-order-create',
  imports: [FormsModule, ReactiveFormsModule, CurrencyPipe, DecimalPipe, MatCardModule, MatFormFieldModule,
    MatInputModule, MatAutocompleteModule, MatSelectModule, MatButtonModule, MatIconModule, MatTableModule,
    MatProgressBarModule],
  templateUrl: './order-create.component.html',
  styleUrl: './order-create.component.scss',
})
export class OrderCreateComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly products = inject(ProductService);
  private readonly orders = inject(OrderService);
  private readonly users = inject(UserService);
  private readonly discounts = inject(DiscountService);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotificationService);
  private readonly router = inject(Router);

  readonly cols = ['product', 'price', 'qty', 'total', 'remove'];
  readonly cart = signal<CartLine[]>([]);
  readonly customers = signal<User[]>([]);
  readonly status = signal<DiscountStatus | null>(null);
  readonly saving = signal(false);
  readonly search = new FormControl<string | Product>('');
  customerId: number | null = null;

  readonly options = toSignal(
    this.search.valueChanges.pipe(
      startWith(''),
      debounceTime(250),
      filter((v): v is string => typeof v === 'string'),
      switchMap((q) => this.products.search({ q, active: true, inStock: true }, { size: 10, sort: 'name,asc' })),
      map((p) => p.content),
    ),
    { initialValue: [] as Product[] },
  );

  readonly subtotal = computed(() => cartSubtotal(this.cart()));
  readonly estimatedDiscount = computed(() => Math.round((this.subtotal() * (this.status()?.normalOrderPct ?? 0)) / 100));
  readonly showPreview = computed(() => !!this.status()?.promotionActive && this.cart().length > 0);

  readonly blank = (): string => '';

  ngOnInit(): void {
    this.discounts.status().subscribe((s) => this.status.set(s));
    if (this.auth.isAdmin()) {
      this.users.search('', 'CUSTOMER', { size: 200, sort: 'fullName,asc' }).subscribe((p) =>
        this.customers.set(p.content.filter((u) => u.active)),
      );
    }
  }

  add(event: MatAutocompleteSelectedEvent): void {
    const product = event.option.value as Product;
    this.cart.update((lines) => {
      const existing = lines.find((l) => l.product.id === product.id);
      if (existing) {
        return lines.map((l) =>
          l === existing ? { ...l, quantity: Math.min(l.quantity + 1, product.stock) } : l,
        );
      }
      return [...lines, { product, quantity: 1 }];
    });
    this.search.setValue('');
  }

  setQty(index: number, value: number): void {
    this.cart.update((lines) =>
      lines.map((l, i) => (i === index ? { ...l, quantity: Math.max(1, Math.min(Number(value) || 1, l.product.stock)) } : l)),
    );
  }

  remove(index: number): void {
    this.cart.update((lines) => lines.filter((_, i) => i !== index));
  }

  submit(): void {
    this.saving.set(true);
    this.orders
      .create({
        customerId: this.customerId,
        items: this.cart().map((l) => ({ productId: l.product.id, quantity: l.quantity })),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe((o) => this.done(o));
  }

  random(): void {
    confirm(this.dialog, {
      title: 'Pedido aleatorio',
      message: 'El sistema seleccionará productos y cantidades al azar y registrará la orden. ¿Continuar?',
      confirmText: 'Generar pedido',
    })
      .pipe(
        filter(Boolean),
        switchMap(() => {
          this.saving.set(true);
          return this.orders.createRandom(this.customerId).pipe(finalize(() => this.saving.set(false)));
        }),
      )
      .subscribe((o) => this.done(o));
  }

  private done(order: Order): void {
    this.notify.success(`Orden #${order.id} registrada`);
    this.dialog
      .open(OrderDetailDialogComponent, { data: order, width: '720px' })
      .afterClosed()
      .subscribe(() => this.router.navigate(['/orders']));
  }
}
