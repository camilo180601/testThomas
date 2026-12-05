import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { DashboardSummary, DiscountStatus } from '../../core/models';
import { DiscountService, ReportService } from '../../core/services/api.services';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-dashboard',
  imports: [MatCardModule, MatIconModule, MatButtonModule, RouterLink, CurrencyPipe, DatePipe, DecimalPipe],
  template: `
    <div class="page-header"><h1>Hola, {{ auth.user()?.fullName }}</h1></div>

    @if (status(); as s) {
      <mat-card class="promo" [class.off]="!s.promotionActive">
        <mat-card-content>
          <div class="promo-row">
            <mat-icon>{{ s.promotionActive ? 'local_offer' : 'event_busy' }}</mat-icon>
            <div class="promo-text">
              @if (s.promotionActive) {
                <b>¡Promoción activa!</b> Del {{ s.rangeStart | date: 'medium' }} al {{ s.rangeEnd | date: 'medium' }} —
                Sus órdenes tienen <b>{{ s.normalOrderPct | number }}%</b> de descuento y los pedidos aleatorios
                <b>{{ s.randomOrderPct | number }}%</b>.
              } @else {
                No hay promoción vigente en este momento. Próxima ventana: {{ s.rangeStart | date: 'medium' }} –
                {{ s.rangeEnd | date: 'medium' }}.
              }
              <div class="muted">
                @if (s.frequentCustomer) {
                  Es cliente frecuente ({{ s.customerOrders }} órdenes): tiene un 5% adicional dentro de la promoción.
                } @else {
                  Lleva {{ s.customerOrders }} de {{ s.frequentCustomerMinOrders }} órdenes para ser cliente frecuente.
                }
              </div>
            </div>
            <a mat-flat-button routerLink="/orders/new">Nueva orden</a>
          </div>
        </mat-card-content>
      </mat-card>
    }

    @if (summary(); as s) {
      <div class="cards">
        <mat-card class="kpi"><div class="value">{{ s.totalProducts }}</div><div class="label">Productos</div></mat-card>
        <mat-card class="kpi"><div class="value">{{ s.activeProducts }}</div><div class="label">Productos activos</div></mat-card>
        <mat-card class="kpi"><div class="value">{{ s.lowStockProducts }}</div><div class="label">Con stock bajo</div></mat-card>
        <mat-card class="kpi"><div class="value">{{ s.totalOrders }}</div><div class="label">Órdenes (no canceladas)</div></mat-card>
        <mat-card class="kpi"><div class="value">{{ s.totalRevenue | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</div>
          <div class="label">Ventas netas</div></mat-card>
        <mat-card class="kpi"><div class="value">{{ s.totalUsers }}</div><div class="label">Usuarios</div></mat-card>
      </div>
    }
  `,
  styles: `
    .promo { margin-bottom: 24px; background: var(--mat-sys-tertiary-container); }
    .promo.off { background: var(--mat-sys-surface-container); }
    .promo-row { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
    .promo-text { flex: 1; min-width: 260px; line-height: 1.6; }
  `,
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly discounts = inject(DiscountService);
  private readonly reports = inject(ReportService);

  readonly status = signal<DiscountStatus | null>(null);
  readonly summary = signal<DashboardSummary | null>(null);

  ngOnInit(): void {
    this.discounts.status().subscribe((s) => this.status.set(s));
    if (this.auth.isAdmin()) {
      this.reports.summary().subscribe((s) => this.summary.set(s));
    }
  }
}
