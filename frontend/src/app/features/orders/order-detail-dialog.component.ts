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
  templateUrl: './order-detail-dialog.component.html',
  styleUrl: './order-detail-dialog.component.scss',
})
export class OrderDetailDialogComponent {
  readonly o = inject<Order>(MAT_DIALOG_DATA);
  readonly cols = ['product', 'qty', 'price', 'total'];
}
