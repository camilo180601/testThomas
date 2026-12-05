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
  template: `
    <h2 mat-dialog-title>Ajustar stock — {{ data.productName }}</h2>
    <mat-dialog-content>
      <p class="muted">Existencias actuales: <b>{{ data.quantity }}</b></p>
      <form [formGroup]="form" id="adjustForm" (ngSubmit)="save()" style="display:flex;flex-direction:column;gap:12px">
        <mat-button-toggle-group formControlName="type">
          <mat-button-toggle value="IN">Entrada</mat-button-toggle>
          <mat-button-toggle value="OUT">Salida</mat-button-toggle>
          <mat-button-toggle value="SET">Conteo físico</mat-button-toggle>
        </mat-button-toggle-group>
        <mat-form-field>
          <mat-label>{{ form.value.type === 'SET' ? 'Cantidad exacta' : 'Unidades' }}</mat-label>
          <input matInput type="number" min="0" formControlName="quantity" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Stock mínimo</mat-label>
          <input matInput type="number" min="0" formControlName="minStock" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Motivo</mat-label>
          <input matInput formControlName="reason" placeholder="Compra a proveedor, merma, inventario..." />
          @if (form.controls.reason.invalid) { <mat-error>Indique el motivo</mat-error> }
        </mat-form-field>
        <p>Resultado: <b [style.color]="result() < 0 ? 'var(--mat-sys-error)' : null">{{ result() }}</b> unidades</p>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      <button mat-flat-button type="submit" form="adjustForm" [disabled]="form.invalid || result() < 0 || saving()">
        Aplicar
      </button>
    </mat-dialog-actions>
  `,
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
