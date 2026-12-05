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
  template: `
    <div class="page-header"><h1>Nueva orden</h1></div>
    @if (saving()) { <mat-progress-bar mode="indeterminate" /> }

    <div class="layout">
      <mat-card class="left">
        <mat-card-content>
          @if (auth.isAdmin()) {
            <mat-form-field class="w100">
              <mat-label>Cliente (vacío = a mi nombre)</mat-label>
              <mat-select [(ngModel)]="customerId">
                <mat-option [value]="null">Yo ({{ auth.user()?.username }})</mat-option>
                @for (c of customers(); track c.id) {
                  <mat-option [value]="c.id">{{ c.fullName }} — {{ c.username }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          }
          <mat-form-field class="w100">
            <mat-label>Agregar producto</mat-label>
            <input matInput [formControl]="search" [matAutocomplete]="auto" placeholder="Escriba nombre o SKU" />
            <mat-icon matSuffix>search</mat-icon>
            <mat-autocomplete #auto="matAutocomplete" (optionSelected)="add($event)" [displayWith]="blank">
              @for (p of options(); track p.id) {
                <mat-option [value]="p">
                  {{ p.name }} <span class="muted">· {{ p.sku }} · {{ p.price | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}
                  · stock {{ p.stock }}</span>
                </mat-option>
              }
            </mat-autocomplete>
          </mat-form-field>

          <table mat-table [dataSource]="cart()" class="full">
            <ng-container matColumnDef="product">
              <th mat-header-cell *matHeaderCellDef>Producto</th>
              <td mat-cell *matCellDef="let l">{{ l.product.name }}<div class="muted">{{ l.product.sku }}</div></td>
            </ng-container>
            <ng-container matColumnDef="price">
              <th mat-header-cell *matHeaderCellDef class="num">Precio</th>
              <td mat-cell *matCellDef="let l" class="num">{{ l.product.price | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</td>
            </ng-container>
            <ng-container matColumnDef="qty">
              <th mat-header-cell *matHeaderCellDef class="num">Cantidad</th>
              <td mat-cell *matCellDef="let l; let i = index" class="num">
                <input class="qty" type="number" min="1" [max]="l.product.stock" [ngModel]="l.quantity"
                       (ngModelChange)="setQty(i, $event)" />
              </td>
            </ng-container>
            <ng-container matColumnDef="total">
              <th mat-header-cell *matHeaderCellDef class="num">Total</th>
              <td mat-cell *matCellDef="let l" class="num">
                {{ l.product.price * l.quantity | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}
              </td>
            </ng-container>
            <ng-container matColumnDef="remove">
              <th mat-header-cell *matHeaderCellDef></th>
              <td mat-cell *matCellDef="let l; let i = index">
                <button mat-icon-button (click)="remove(i)" aria-label="Quitar"><mat-icon>close</mat-icon></button>
              </td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="cols"></tr>
            <tr mat-row *matRowDef="let row; columns: cols"></tr>
          </table>
          @if (!cart().length) { <div class="empty">Agregue productos a la orden</div> }
        </mat-card-content>
      </mat-card>

      <mat-card class="right">
        <mat-card-header><mat-card-title>Resumen</mat-card-title></mat-card-header>
        <mat-card-content>
          <div class="line">Subtotal <b>{{ subtotal() | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</b></div>
          @if (showPreview()) {
            <div class="line">Descuento estimado ({{ status()?.normalOrderPct | number }}%)
              <b>-{{ estimatedDiscount() | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</b></div>
            <div class="line grand">Total estimado
              <b>{{ subtotal() - estimatedDiscount() | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</b></div>
          }
          <p class="muted">
            @if (status()?.promotionActive) {
              Promoción vigente: {{ status()?.normalOrderPct | number }}% en órdenes normales y
              {{ status()?.randomOrderPct | number }}% en pedidos aleatorios
              @if (status()?.frequentCustomer) { (incluye 5% por cliente frecuente) }.
            } @else {
              No hay promoción vigente: la orden se registrará sin descuento.
            }
            El descuento definitivo se calcula al registrar la orden.
          </p>
          <button mat-flat-button class="w100" [disabled]="!cart().length || saving()" (click)="submit()">
            <mat-icon>check</mat-icon> Registrar orden
          </button>
          <div class="or">o</div>
          <button mat-stroked-button class="w100 random" [disabled]="saving()" (click)="random()">
            <mat-icon>casino</mat-icon> Pedido aleatorio
          </button>
          <p class="muted">El sistema elige productos y cantidades al azar
            @if (status()?.promotionActive) { con <b>{{ status()?.randomOrderPct | number }}%</b> de descuento }.</p>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: 1fr 340px; gap: 16px; align-items: start; }
    @media (max-width: 960px) { .layout { grid-template-columns: 1fr; } }
    .w100 { width: 100%; }
    .qty { width: 64px; padding: 6px; text-align: right; border: 1px solid var(--mat-sys-outline-variant); border-radius: 6px; }
    .line { display: flex; justify-content: space-between; margin: 8px 0; }
    .grand { font-size: 1.15em; border-top: 1px solid var(--mat-sys-outline-variant); padding-top: 8px; }
    .or { text-align: center; margin: 8px 0; color: var(--mat-sys-on-surface-variant); }
  `,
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
