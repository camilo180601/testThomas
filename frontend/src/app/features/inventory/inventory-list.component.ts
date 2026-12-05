import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, filter, finalize } from 'rxjs';
import { Inventory, Page } from '../../core/models';
import { InventoryService } from '../../core/services/api.services';
import { StatusChipComponent } from '../../shared/status-chip.component';
import { StockAdjustDialogComponent } from './stock-adjust-dialog.component';

@Component({
  selector: 'app-inventory-list',
  imports: [ReactiveFormsModule, DatePipe, MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule,
    MatCheckboxModule, MatButtonModule, MatIconModule, MatCardModule, MatProgressBarModule, MatTooltipModule,
    StatusChipComponent],
  template: `
    <div class="page-header"><h1>Inventario</h1></div>
    <div class="filters">
      <mat-form-field>
        <mat-label>Buscar por producto o SKU</mat-label>
        <input matInput [formControl]="search" />
        <mat-icon matSuffix>search</mat-icon>
      </mat-form-field>
      <mat-checkbox [formControl]="lowStock">Solo stock bajo</mat-checkbox>
    </div>
    <mat-card class="table-card">
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      <table mat-table [dataSource]="page()?.content ?? []" class="full">
        <ng-container matColumnDef="sku">
          <th mat-header-cell *matHeaderCellDef>SKU</th>
          <td mat-cell *matCellDef="let i">{{ i.sku }}</td>
        </ng-container>
        <ng-container matColumnDef="product">
          <th mat-header-cell *matHeaderCellDef>Producto</th>
          <td mat-cell *matCellDef="let i">
            {{ i.productName }} @if (!i.productActive) { <app-status-chip status="INACTIVE" /> }
          </td>
        </ng-container>
        <ng-container matColumnDef="quantity">
          <th mat-header-cell *matHeaderCellDef class="num">Existencias</th>
          <td mat-cell *matCellDef="let i" class="num"><b>{{ i.quantity }}</b></td>
        </ng-container>
        <ng-container matColumnDef="minStock">
          <th mat-header-cell *matHeaderCellDef class="num">Mínimo</th>
          <td mat-cell *matCellDef="let i" class="num">{{ i.minStock }}</td>
        </ng-container>
        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>Estado</th>
          <td mat-cell *matCellDef="let i">
            <app-status-chip [status]="i.lowStock ? 'LOW' : 'ACTIVE'" [text]="i.lowStock ? 'Stock bajo' : 'OK'" />
          </td>
        </ng-container>
        <ng-container matColumnDef="updated">
          <th mat-header-cell *matHeaderCellDef>Última modificación</th>
          <td mat-cell *matCellDef="let i">{{ i.updatedAt | date: 'short' }} <span class="muted">{{ i.updatedBy }}</span></td>
        </ng-container>
        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let i">
            <button mat-stroked-button (click)="adjust(i)"><mat-icon>tune</mat-icon> Ajustar</button>
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>
      </table>
      <mat-paginator [length]="page()?.totalElements ?? 0" [pageSize]="size" [pageIndex]="pageIndex"
                     [pageSizeOptions]="[10, 25, 50]" (page)="onPage($event)" />
    </mat-card>
  `,
})
export class InventoryListComponent implements OnInit {
  private readonly service = inject(InventoryService);
  private readonly dialog = inject(MatDialog);

  readonly columns = ['sku', 'product', 'quantity', 'minStock', 'status', 'updated', 'actions'];
  readonly page = signal<Page<Inventory> | null>(null);
  readonly loading = signal(false);
  readonly search = new FormControl('', { nonNullable: true });
  readonly lowStock = new FormControl(false, { nonNullable: true });
  pageIndex = 0;
  size = 10;

  ngOnInit(): void {
    this.search.valueChanges.pipe(debounceTime(350)).subscribe(() => this.reload());
    this.lowStock.valueChanges.subscribe(() => this.reload());
    this.load();
  }

  reload(): void {
    this.pageIndex = 0;
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.service
      .search(this.search.value, this.lowStock.value, { page: this.pageIndex, size: this.size })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((p) => this.page.set(p));
  }

  onPage(e: PageEvent): void {
    this.pageIndex = e.pageIndex;
    this.size = e.pageSize;
    this.load();
  }

  adjust(item: Inventory): void {
    this.dialog
      .open(StockAdjustDialogComponent, { data: item, width: '480px' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.load());
  }
}
