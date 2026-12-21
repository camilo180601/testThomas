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
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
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
