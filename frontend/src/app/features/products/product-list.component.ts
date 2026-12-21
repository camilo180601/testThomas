import { CurrencyPipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, filter, finalize, switchMap } from 'rxjs';
import { Page, Product, ProductFilter } from '../../core/models';
import { ProductService } from '../../core/services/api.services';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { confirm } from '../../shared/confirm-dialog.component';
import { StatusChipComponent } from '../../shared/status-chip.component';
import { ProductFormDialogComponent } from './product-form-dialog.component';

@Component({
  selector: 'app-product-list',
  imports: [
    ReactiveFormsModule, CurrencyPipe, MatTableModule, MatPaginatorModule, MatSortModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatCheckboxModule, MatButtonModule, MatIconModule, MatCardModule,
    MatMenuModule, MatProgressBarModule, MatTooltipModule, StatusChipComponent,
  ],
  templateUrl: './product-list.component.html',
})
export class ProductListComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly service = inject(ProductService);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotificationService);

  readonly page = signal<Page<Product> | null>(null);
  readonly categories = signal<string[]>([]);
  readonly loading = signal(false);
  readonly columns = signal(['sku', 'name', 'category', 'price', 'stock', 'active']);

  pageIndex = 0;
  size = 10;
  sort = 'name,asc';

  readonly filters = inject(FormBuilder).group({
    q: [''],
    category: [''],
    minPrice: [null as number | null],
    maxPrice: [null as number | null],
    active: [null as boolean | null],
    inStock: [false],
  });

  ngOnInit(): void {
    if (this.auth.isAdmin()) {
      this.columns.update((c) => [...c, 'actions']);
    }
    this.service.categories().subscribe((c) => this.categories.set(c));
    this.filters.valueChanges.pipe(debounceTime(350)).subscribe(() => {
      this.pageIndex = 0;
      this.load();
    });
    this.load();
  }

  load(): void {
    const f = this.filters.getRawValue();
    const filter: ProductFilter = { ...f, inStock: f.inStock || null };
    if (!this.auth.isAdmin()) {
      filter.active = true;
    }
    this.loading.set(true);
    this.service
      .search(filter, { page: this.pageIndex, size: this.size, sort: this.sort })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((p) => this.page.set(p));
  }

  resetFilters(): void {
    this.filters.reset({ q: '', category: '', minPrice: null, maxPrice: null, active: null, inStock: false });
  }

  onPage(e: PageEvent): void {
    this.pageIndex = e.pageIndex;
    this.size = e.pageSize;
    this.load();
  }

  onSort(s: Sort): void {
    this.sort = s.direction ? `${s.active},${s.direction}` : 'name,asc';
    this.load();
  }

  openForm(product?: Product): void {
    this.dialog
      .open(ProductFormDialogComponent, { data: { product, categories: this.categories() }, width: '640px' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.load();
        this.service.categories().subscribe((c) => this.categories.set(c));
      });
  }

  toggle(p: Product): void {
    this.service.setActive(p.id, !p.active).subscribe(() => {
      this.notify.success(`Producto ${p.active ? 'desactivado' : 'activado'}`);
      this.load();
    });
  }

  remove(p: Product): void {
    confirm(this.dialog, { title: 'Eliminar producto', message: `¿Eliminar "${p.name}"?`, confirmText: 'Eliminar' })
      .pipe(filter(Boolean), switchMap(() => this.service.delete(p.id)))
      .subscribe(() => {
        this.notify.success('Producto eliminado');
        this.load();
      });
  }
}
