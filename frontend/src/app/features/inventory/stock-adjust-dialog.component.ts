import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { finalize } from 'rxjs';
import { AdjustmentType, Inventory } from '../../core/models';
import { InventoryService } from '../../core/services/api.services';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-stock-adjust-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule,
    MatButtonToggleModule],
  templateUrl: './stock-adjust-dialog.component.html',
})
export class StockAdjustDialogComponent {
  readonly data = inject<Inventory>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<StockAdjustDialogComponent>);
  private readonly service = inject(InventoryService);
  private readonly notify = inject(NotificationService);
  readonly saving = signal(false);

  readonly form = inject(FormBuilder).nonNullable.group({
    type: ['IN' as AdjustmentType, Validators.required],
    quantity: [1, [Validators.required, Validators.min(0)]],
    minStock: [this.data.minStock, Validators.min(0)],
    reason: ['', [Validators.required, Validators.maxLength(255)]],
  });

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  readonly result = computed(() => {
    const v = this.value();
    const qty = Number(v.quantity ?? 0);
    if (v.type === 'IN') return this.data.quantity + qty;
    if (v.type === 'OUT') return this.data.quantity - qty;
    return qty;
  });

  save(): void {
    this.saving.set(true);
    this.service
      .adjust(this.data.productId, this.form.getRawValue())
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe(() => {
        this.notify.success('Inventario actualizado');
        this.ref.close(true);
      });
  }
}
