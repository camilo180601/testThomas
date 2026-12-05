import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { forkJoin } from 'rxjs';
import { Product, TopCustomer, TopProduct } from '../../core/models';
import { ReportService } from '../../core/services/api.services';

/** Genera y descarga un CSV a partir de filas planas. */
export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) {
    return '';
  }
  const headers = Object.keys(rows[0]);
  const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
}

@Component({
  selector: 'app-reports',
  imports: [MatTabsModule, MatTableModule, MatCardModule, MatButtonModule, MatIconModule, CurrencyPipe],
  template: `
    <div class="page-header"><h1>Reportes</h1></div>
    <mat-card>
      <mat-tab-group>
        <mat-tab label="Top 5 más vendidos">
          <div class="tab">
            <div class="bars">
              @for (p of topProducts(); track p.productId) {
                <div class="bar-row">
                  <span class="bar-label">{{ p.name }}</span>
                  <div class="bar" [style.width.%]="(p.unitsSold / maxUnits()) * 100"></div>
                  <span class="bar-value">{{ p.unitsSold }} u.</span>
                </div>
              }
            </div>
            <table mat-table [dataSource]="topProducts()" class="full">
              <ng-container matColumnDef="rank"><th mat-header-cell *matHeaderCellDef>#</th>
                <td mat-cell *matCellDef="let p; let i = index">{{ i + 1 }}</td></ng-container>
              <ng-container matColumnDef="name"><th mat-header-cell *matHeaderCellDef>Producto</th>
                <td mat-cell *matCellDef="let p">{{ p.name }} <span class="muted">{{ p.sku }}</span></td></ng-container>
              <ng-container matColumnDef="category"><th mat-header-cell *matHeaderCellDef>Categoría</th>
                <td mat-cell *matCellDef="let p">{{ p.category }}</td></ng-container>
              <ng-container matColumnDef="units"><th mat-header-cell *matHeaderCellDef class="num">Unidades</th>
                <td mat-cell *matCellDef="let p" class="num">{{ p.unitsSold }}</td></ng-container>
              <ng-container matColumnDef="revenue"><th mat-header-cell *matHeaderCellDef class="num">Ventas brutas</th>
                <td mat-cell *matCellDef="let p" class="num">{{ p.revenue | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</td></ng-container>
              <tr mat-header-row *matHeaderRowDef="productCols"></tr>
              <tr mat-row *matRowDef="let row; columns: productCols"></tr>
            </table>
            @if (!topProducts().length) { <div class="empty">Aún no hay ventas</div> }
            <button mat-stroked-button (click)="download('top-productos', topProducts())"><mat-icon>download</mat-icon> CSV</button>
          </div>
        </mat-tab>

        <mat-tab label="Top 5 clientes frecuentes">
          <div class="tab">
            <table mat-table [dataSource]="topCustomers()" class="full">
              <ng-container matColumnDef="rank"><th mat-header-cell *matHeaderCellDef>#</th>
                <td mat-cell *matCellDef="let c; let i = index">{{ i + 1 }}</td></ng-container>
              <ng-container matColumnDef="name"><th mat-header-cell *matHeaderCellDef>Cliente</th>
                <td mat-cell *matCellDef="let c">{{ c.fullName }}<div class="muted">{{ c.username }} · {{ c.email }}</div></td></ng-container>
              <ng-container matColumnDef="orders"><th mat-header-cell *matHeaderCellDef class="num">Órdenes</th>
                <td mat-cell *matCellDef="let c" class="num">{{ c.orderCount }}</td></ng-container>
              <ng-container matColumnDef="spent"><th mat-header-cell *matHeaderCellDef class="num">Total comprado</th>
                <td mat-cell *matCellDef="let c" class="num">{{ c.totalSpent | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</td></ng-container>
              <ng-container matColumnDef="frequent"><th mat-header-cell *matHeaderCellDef>Frecuente</th>
                <td mat-cell *matCellDef="let c">
                  @if (c.frequent) { <span class="chip ok">Sí (+5%)</span> } @else { <span class="chip warn">No</span> }
                </td></ng-container>
              <tr mat-header-row *matHeaderRowDef="customerCols"></tr>
              <tr mat-row *matRowDef="let row; columns: customerCols"></tr>
            </table>
            @if (!topCustomers().length) { <div class="empty">Aún no hay órdenes</div> }
            <button mat-stroked-button (click)="download('top-clientes', topCustomers())"><mat-icon>download</mat-icon> CSV</button>
          </div>
        </mat-tab>

        <mat-tab label="Productos activos ({{ activeProducts().length }})">
          <div class="tab">
            <table mat-table [dataSource]="activeProducts()" class="full">
              <ng-container matColumnDef="sku"><th mat-header-cell *matHeaderCellDef>SKU</th>
                <td mat-cell *matCellDef="let p">{{ p.sku }}</td></ng-container>
              <ng-container matColumnDef="name"><th mat-header-cell *matHeaderCellDef>Producto</th>
                <td mat-cell *matCellDef="let p">{{ p.name }}</td></ng-container>
              <ng-container matColumnDef="category"><th mat-header-cell *matHeaderCellDef>Categoría</th>
                <td mat-cell *matCellDef="let p">{{ p.category }}</td></ng-container>
              <ng-container matColumnDef="price"><th mat-header-cell *matHeaderCellDef class="num">Precio</th>
                <td mat-cell *matCellDef="let p" class="num">{{ p.price | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</td></ng-container>
              <ng-container matColumnDef="stock"><th mat-header-cell *matHeaderCellDef class="num">Stock</th>
                <td mat-cell *matCellDef="let p" class="num">{{ p.stock }}</td></ng-container>
              <tr mat-header-row *matHeaderRowDef="activeCols"></tr>
              <tr mat-row *matRowDef="let row; columns: activeCols"></tr>
            </table>
            <button mat-stroked-button (click)="download('productos-activos', activeProducts())"><mat-icon>download</mat-icon> CSV</button>
          </div>
        </mat-tab>
      </mat-tab-group>
    </mat-card>
  `,
  styles: `
    .tab { padding: 16px 4px; display: flex; flex-direction: column; gap: 16px; align-items: flex-start; }
    .tab table { align-self: stretch; }
    .bars { align-self: stretch; display: flex; flex-direction: column; gap: 6px; }
    .bar-row { display: grid; grid-template-columns: 200px 1fr 70px; align-items: center; gap: 8px; }
    .bar-label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bar { height: 18px; border-radius: 4px; background: var(--mat-sys-primary); min-width: 4px; }
    .bar-value { text-align: right; }
  `,
})
export class ReportsComponent implements OnInit {
  private readonly reports = inject(ReportService);

  readonly productCols = ['rank', 'name', 'category', 'units', 'revenue'];
  readonly customerCols = ['rank', 'name', 'orders', 'spent', 'frequent'];
  readonly activeCols = ['sku', 'name', 'category', 'price', 'stock'];
  readonly topProducts = signal<TopProduct[]>([]);
  readonly topCustomers = signal<TopCustomer[]>([]);
  readonly activeProducts = signal<Product[]>([]);
  readonly maxUnits = computed(() => Math.max(1, ...this.topProducts().map((p) => p.unitsSold)));

  ngOnInit(): void {
    forkJoin([this.reports.topProducts(), this.reports.topCustomers(), this.reports.activeProducts()]).subscribe(
      ([p, c, a]) => {
        this.topProducts.set(p);
        this.topCustomers.set(c);
        this.activeProducts.set(a);
      },
    );
  }

  download(name: string, rows: object[]): void {
    const blob = new Blob(['﻿' + toCsv(rows as Record<string, unknown>[])], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
