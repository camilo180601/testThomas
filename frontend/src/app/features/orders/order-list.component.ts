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
  templateUrl: './order-list.component.html',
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
