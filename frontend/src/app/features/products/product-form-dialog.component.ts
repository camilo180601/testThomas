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
  template: `
    <h2 mat-dialog-title>{{ data.product ? 'Editar producto' : 'Nuevo producto' }}</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="form-grid" id="productForm" (ngSubmit)="save()">
        <mat-form-field>
          <mat-label>SKU</mat-label>
          <input matInput formControlName="sku" />
          @if (form.controls.sku.invalid) { <mat-error>Requerido (máx. 40)</mat-error> }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Categoría</mat-label>
          <input matInput formControlName="category" [matAutocomplete]="cat" />
          <mat-autocomplete #cat="matAutocomplete">
            @for (c of data.categories; track c) { <mat-option [value]="c">{{ c }}</mat-option> }
          </mat-autocomplete>
          @if (form.controls.category.invalid) { <mat-error>Requerido</mat-error> }
        </mat-form-field>
        <mat-form-field class="full-row">
          <mat-label>Nombre</mat-label>
          <input matInput formControlName="name" />
          @if (form.controls.name.invalid) { <mat-error>Requerido (máx. 150)</mat-error> }
        </mat-form-field>
        <mat-form-field class="full-row">
          <mat-label>Descripción</mat-label>
          <textarea matInput rows="2" formControlName="description"></textarea>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Precio (COP)</mat-label>
          <input matInput type="number" min="0" formControlName="price" />
          @if (form.controls.price.invalid) { <mat-error>Debe ser mayor a 0</mat-error> }
        </mat-form-field>
        @if (!data.product) {
          <mat-form-field>
            <mat-label>Stock inicial</mat-label>
            <input matInput type="number" min="0" formControlName="initialStock" />
          </mat-form-field>
        }
        <mat-form-field>
          <mat-label>Stock mínimo</mat-label>
          <input matInput type="number" min="0" formControlName="minStock" />
        </mat-form-field>
        <mat-slide-toggle formControlName="active">Activo</mat-slide-toggle>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      <button mat-flat-button type="submit" form="productForm" [disabled]="form.invalid || saving()">Guardar</button>
    </mat-dialog-actions>
  `,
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
