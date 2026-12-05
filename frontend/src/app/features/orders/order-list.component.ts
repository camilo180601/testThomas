import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { filter, finalize, switchMap } from 'rxjs';
import { Order, ORDER_STATUS_LABELS, OrderStatus, Page } from '../../core/models';
import { OrderService } from '../../core/services/api.services';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { confirm } from '../../shared/confirm-dialog.component';
import { StatusChipComponent } from '../../shared/status-chip.component';
import { OrderDetailDialogComponent } from './order-detail-dialog.component';

@Component({
  selector: 'app-order-list',
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe, DatePipe, DecimalPipe, MatTableModule, MatPaginatorModule,
    MatFormFieldModule, MatSelectModule, MatButtonModule, MatIconModule, MatCardModule, MatMenuModule,
    MatProgressBarModule, StatusChipComponent],
  template: `
    <div class="page-header">
      <h1>{{ auth.isAdmin() ? 'Órdenes' : 'Mis órdenes' }}</h1>
      <a mat-flat-button routerLink="/orders/new"><mat-icon>add_shopping_cart</mat-icon> Nueva orden</a>
    </div>
    <div class="filters">
      <mat-form-field>
        <mat-label>Estado</mat-label>
        <mat-select [formControl]="status">
          <mat-option [value]="null">Todos</mat-option>
          @for (s of statuses; track s) { <mat-option [value]="s">{{ labels[s] }}</mat-option> }
        </mat-select>
      </mat-form-field>
    </div>
    <mat-card class="table-card">
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      <table mat-table [dataSource]="page()?.content ?? []" class="full">
        <ng-container matColumnDef="id">
          <th mat-header-cell *matHeaderCellDef>#</th>
          <td mat-cell *matCellDef="let o">{{ o.id }}</td>
        </ng-container>
        <ng-container matColumnDef="date">
          <th mat-header-cell *matHeaderCellDef>Fecha</th>
          <td mat-cell *matCellDef="let o">{{ o.createdAt | date: 'short' }}</td>
        </ng-container>
        <ng-container matColumnDef="customer">
          <th mat-header-cell *matHeaderCellDef>Cliente</th>
          <td mat-cell *matCellDef="let o">{{ o.customerName }}<div class="muted">{{ o.customerUsername }}</div></td>
        </ng-container>
        <ng-container matColumnDef="items">
          <th mat-header-cell *matHeaderCellDef class="num">Ítems</th>
          <td mat-cell *matCellDef="let o" class="num">{{ o.items.length }}</td>
        </ng-container>
        <ng-container matColumnDef="discount">
          <th mat-header-cell *matHeaderCellDef>Descuento</th>
          <td mat-cell *matCellDef="let o">
            @if (o.discountPercentage > 0) {
              <b>{{ o.discountPercentage | number: '1.0-2' }}%</b>
              @if (o.randomOrder) { <span class="discount-tag">aleatorio</span> }
            } @else { <span class="muted">—</span> }
          </td>
        </ng-container>
        <ng-container matColumnDef="total">
          <th mat-header-cell *matHeaderCellDef class="num">Total</th>
          <td mat-cell *matCellDef="let o" class="num">
            <b>{{ o.total | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</b>
            @if (o.discountAmount > 0) {
              <div class="muted"><s>{{ o.subtotal | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</s></div>
            }
          </td>
        </ng-container>
        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>Estado</th>
          <td mat-cell *matCellDef="let o"><app-status-chip [status]="o.status" /></td>
        </ng-container>
        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let o">
            <button mat-icon-button (click)="view(o)" aria-label="Ver"><mat-icon>visibility</mat-icon></button>
            <button mat-icon-button [matMenuTriggerFor]="menu" aria-label="Acciones"><mat-icon>more_vert</mat-icon></button>
            <mat-menu #menu="matMenu">
              @if (auth.isAdmin()) {
                @for (s of nextStatuses(o); track s) {
                  <button mat-menu-item (click)="changeStatus(o, s)">Marcar como {{ labels[s] }}</button>
                }
                <button mat-menu-item (click)="remove(o)"><mat-icon>delete</mat-icon> Eliminar</button>
              } @else if (o.status === 'PENDING') {
                <button mat-menu-item (click)="cancel(o)"><mat-icon>cancel</mat-icon> Cancelar orden</button>
              } @else {
                <button mat-menu-item disabled>Sin acciones disponibles</button>
              }
            </mat-menu>
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>
      </table>
      @if (page()?.totalElements === 0) { <div class="empty">No hay órdenes</div> }
      <mat-paginator [length]="page()?.totalElements ?? 0" [pageSize]="size" [pageIndex]="pageIndex"
                     [pageSizeOptions]="[10, 25, 50]" (page)="onPage($event)" />
    </mat-card>
  `,
})
export class OrderListComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly service = inject(OrderService);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotificationService);

  readonly labels = ORDER_STATUS_LABELS;
  readonly statuses = Object.keys(ORDER_STATUS_LABELS) as OrderStatus[];
  readonly columns = ['id', 'date', 'customer', 'items', 'discount', 'total', 'status', 'actions'];
  readonly page = signal<Page<Order> | null>(null);
  readonly loading = signal(false);
  readonly status = new FormControl<OrderStatus | null>(null);
  pageIndex = 0;
  size = 10;

  ngOnInit(): void {
    this.status.valueChanges.subscribe(() => {
      this.pageIndex = 0;
      this.load();
    });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.service
      .search({ status: this.status.value }, { page: this.pageIndex, size: this.size, sort: 'createdAt,desc' })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((p) => this.page.set(p));
  }

  onPage(e: PageEvent): void {
    this.pageIndex = e.pageIndex;
    this.size = e.pageSize;
    this.load();
  }

  nextStatuses(o: Order): OrderStatus[] {
    if (o.status === 'DELIVERED' || o.status === 'CANCELLED') {
      return [];
    }
    return this.statuses.filter((s) => s !== o.status && s !== 'PENDING');
  }

  view(o: Order): void {
    this.dialog.open(OrderDetailDialogComponent, { data: o, width: '720px' });
  }

  changeStatus(o: Order, s: OrderStatus): void {
    const msg = s === 'CANCELLED' ? 'Se devolverán las existencias al inventario.' : '';
    confirm(this.dialog, { title: `Orden #${o.id}`, message: `¿Cambiar estado a ${this.labels[s]}? ${msg}` })
      .pipe(filter(Boolean), switchMap(() => this.service.updateStatus(o.id, s)))
      .subscribe(() => {
        this.notify.success('Estado actualizado');
        this.load();
      });
  }

  cancel(o: Order): void {
    confirm(this.dialog, { title: 'Cancelar orden', message: `¿Cancelar la orden #${o.id}?`, confirmText: 'Sí, cancelar' })
      .pipe(filter(Boolean), switchMap(() => this.service.cancel(o.id)))
      .subscribe(() => {
        this.notify.success('Orden cancelada');
        this.load();
      });
  }

  remove(o: Order): void {
    confirm(this.dialog, { title: 'Eliminar orden', message: `¿Eliminar la orden #${o.id}?`, confirmText: 'Eliminar' })
      .pipe(filter(Boolean), switchMap(() => this.service.delete(o.id)))
      .subscribe(() => {
        this.notify.success('Orden eliminada');
        this.load();
      });
  }
}
