import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { finalize } from 'rxjs';
import { Product, ProductRequest } from '../../core/models';
import { ProductService } from '../../core/services/api.services';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-product-form-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule,
    MatSlideToggleModule, MatAutocompleteModule],
  templateUrl: './product-form-dialog.component.html',
})
export class ProductFormDialogComponent {
  readonly data = inject<{ product?: Product; categories: string[] }>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ProductFormDialogComponent>);
  private readonly service = inject(ProductService);
  private readonly notify = inject(NotificationService);
  readonly saving = signal(false);

  readonly form = inject(FormBuilder).group({
    sku: [this.data.product?.sku ?? '', [Validators.required, Validators.maxLength(40)]],
    name: [this.data.product?.name ?? '', [Validators.required, Validators.maxLength(150)]],
    description: [this.data.product?.description ?? '', Validators.maxLength(1000)],
    category: [this.data.product?.category ?? '', [Validators.required, Validators.maxLength(80)]],
    price: [this.data.product?.price ?? (null as number | null), [Validators.required, Validators.min(0.01)]],
    initialStock: [0, Validators.min(0)],
    minStock: [this.data.product?.minStock ?? 5, Validators.min(0)],
    active: [this.data.product?.active ?? true],
  });

  save(): void {
    if (this.form.invalid) {
      return;
    }
    const body = this.form.getRawValue() as ProductRequest;
    this.saving.set(true);
    const request$ = this.data.product
      ? this.service.update(this.data.product.id, body)
      : this.service.create(body);
    request$.pipe(finalize(() => this.saving.set(false))).subscribe(() => {
      this.notify.success('Producto guardado');
      this.ref.close(true);
    });
  }
}
