import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { Order } from '../../core/models';
import { StatusChipComponent } from '../../shared/status-chip.component';

@Component({
  selector: 'app-order-detail-dialog',
  imports: [MatDialogModule, MatButtonModule, MatTableModule, MatIconModule, CurrencyPipe, DatePipe, DecimalPipe,
    StatusChipComponent],
  template: `
    <h2 mat-dialog-title>
      Orden #{{ o.id }} <app-status-chip [status]="o.status" />
      @if (o.randomOrder) { <span class="discount-tag">Pedido aleatorio</span> }
    </h2>
    <mat-dialog-content>
      <p class="muted">
        Cliente: <b>{{ o.customerName }}</b> ({{ o.customerUsername }}) · {{ o.createdAt | date: 'medium' }}
        @if (o.createdBy && o.createdBy !== o.customerUsername) { · registrada por {{ o.createdBy }} }
      </p>
      <table mat-table [dataSource]="o.items" class="full">
        <ng-container matColumnDef="product">
          <th mat-header-cell *matHeaderCellDef>Producto</th>
          <td mat-cell *matCellDef="let i">{{ i.productName }} <span class="muted">{{ i.sku }}</span></td>
        </ng-container>
        <ng-container matColumnDef="qty">
          <th mat-header-cell *matHeaderCellDef class="num">Cant.</th>
          <td mat-cell *matCellDef="let i" class="num">{{ i.quantity }}</td>
        </ng-container>
        <ng-container matColumnDef="price">
          <th mat-header-cell *matHeaderCellDef class="num">Precio</th>
          <td mat-cell *matCellDef="let i" class="num">{{ i.unitPrice | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</td>
        </ng-container>
        <ng-container matColumnDef="total">
          <th mat-header-cell *matHeaderCellDef class="num">Total</th>
          <td mat-cell *matCellDef="let i" class="num">{{ i.lineTotal | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="cols"></tr>
        <tr mat-row *matRowDef="let row; columns: cols"></tr>
      </table>
      <div class="totals">
        <div>Subtotal <span>{{ o.subtotal | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</span></div>
        <div>
          Descuento ({{ o.discountPercentage | number: '1.0-2' }}%)
          <span>-{{ o.discountAmount | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</span>
        </div>
        @if (o.appliedDiscounts.length) {
          <div class="tags">@for (d of o.appliedDiscounts; track d) { <span class="discount-tag">{{ d }}</span> }</div>
        } @else {
          <div class="muted">Sin descuentos (fuera del rango de promoción)</div>
        }
        <div class="grand">Total <span>{{ o.total | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</span></div>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end"><button mat-flat-button mat-dialog-close>Cerrar</button></mat-dialog-actions>
  `,
  styles: `
    .totals { margin-top: 16px; display: flex; flex-direction: column; gap: 4px; align-items: flex-end; }
    .totals > div { display: flex; gap: 24px; justify-content: space-between; min-width: 300px; }
    .tags { justify-content: flex-end !important; }
    .grand { font-size: 1.2em; font-weight: 600; border-top: 1px solid var(--mat-sys-outline-variant); padding-top: 6px; }
  `,
})
export class OrderDetailDialogComponent {
  readonly o = inject<Order>(MAT_DIALOG_DATA);
  readonly cols = ['product', 'qty', 'price', 'total'];
}
