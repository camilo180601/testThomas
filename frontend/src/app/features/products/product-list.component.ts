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
  template: `
    <div class="page-header">
      <h1>Productos</h1>
      @if (auth.isAdmin()) {
        <button mat-flat-button (click)="openForm()"><mat-icon>add</mat-icon> Nuevo producto</button>
      }
    </div>

    <form class="filters" [formGroup]="filters">
      <mat-form-field>
        <mat-label>Buscar (nombre, SKU, descripción)</mat-label>
        <input matInput formControlName="q" />
        <mat-icon matSuffix>search</mat-icon>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Categoría</mat-label>
        <mat-select formControlName="category">
          <mat-option [value]="''">Todas</mat-option>
          @for (c of categories(); track c) { <mat-option [value]="c">{{ c }}</mat-option> }
        </mat-select>
      </mat-form-field>
      <mat-form-field style="width: 140px">
        <mat-label>Precio mín.</mat-label>
        <input matInput type="number" min="0" formControlName="minPrice" />
      </mat-form-field>
      <mat-form-field style="width: 140px">
        <mat-label>Precio máx.</mat-label>
        <input matInput type="number" min="0" formControlName="maxPrice" />
      </mat-form-field>
      @if (auth.isAdmin()) {
        <mat-form-field style="width: 140px">
          <mat-label>Estado</mat-label>
          <mat-select formControlName="active">
            <mat-option [value]="null">Todos</mat-option>
            <mat-option [value]="true">Activos</mat-option>
            <mat-option [value]="false">Inactivos</mat-option>
          </mat-select>
        </mat-form-field>
      }
      <mat-checkbox formControlName="inStock">Solo con existencias</mat-checkbox>
      <button mat-button type="button" (click)="resetFilters()"><mat-icon>filter_alt_off</mat-icon> Limpiar</button>
    </form>

    <mat-card class="table-card">
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      <table mat-table [dataSource]="page()?.content ?? []" matSort (matSortChange)="onSort($event)" class="full">
        <ng-container matColumnDef="sku">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>SKU</th>
          <td mat-cell *matCellDef="let p">{{ p.sku }}</td>
        </ng-container>
        <ng-container matColumnDef="name">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Nombre</th>
          <td mat-cell *matCellDef="let p">{{ p.name }}<div class="muted">{{ p.description }}</div></td>
        </ng-container>
        <ng-container matColumnDef="category">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>Categoría</th>
          <td mat-cell *matCellDef="let p">{{ p.category }}</td>
        </ng-container>
        <ng-container matColumnDef="price">
          <th mat-header-cell *matHeaderCellDef mat-sort-header class="num">Precio</th>
          <td mat-cell *matCellDef="let p" class="num">{{ p.price | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</td>
        </ng-container>
        <ng-container matColumnDef="stock">
          <th mat-header-cell *matHeaderCellDef class="num">Stock</th>
          <td mat-cell *matCellDef="let p" class="num">
            {{ p.stock }} @if (p.lowStock) { <app-status-chip status="LOW" /> }
          </td>
        </ng-container>
        <ng-container matColumnDef="active">
          <th mat-header-cell *matHeaderCellDef>Estado</th>
          <td mat-cell *matCellDef="let p"><app-status-chip [status]="p.active ? 'ACTIVE' : 'INACTIVE'" /></td>
        </ng-container>
        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let p">
            <button mat-icon-button [matMenuTriggerFor]="menu" aria-label="Acciones"><mat-icon>more_vert</mat-icon></button>
            <mat-menu #menu="matMenu">
              <button mat-menu-item (click)="openForm(p)"><mat-icon>edit</mat-icon> Editar</button>
              <button mat-menu-item (click)="toggle(p)">
                <mat-icon>{{ p.active ? 'toggle_off' : 'toggle_on' }}</mat-icon> {{ p.active ? 'Desactivar' : 'Activar' }}
              </button>
              <button mat-menu-item (click)="remove(p)"><mat-icon>delete</mat-icon> Eliminar</button>
            </mat-menu>
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns()"></tr>
        <tr mat-row *matRowDef="let row; columns: columns()"></tr>
      </table>
      @if (page()?.totalElements === 0) { <div class="empty">No se encontraron productos con esos criterios</div> }
      <mat-paginator [length]="page()?.totalElements ?? 0" [pageSize]="size" [pageIndex]="pageIndex"
                     [pageSizeOptions]="[5, 10, 25, 50]" (page)="onPage($event)" showFirstLastButtons />
    </mat-card>
  `,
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
