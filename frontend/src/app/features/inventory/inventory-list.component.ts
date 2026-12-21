import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, filter, finalize } from 'rxjs';
import { Inventory, Page } from '../../core/models';
import { InventoryService } from '../../core/services/api.services';
import { StatusChipComponent } from '../../shared/status-chip.component';
import { StockAdjustDialogComponent } from './stock-adjust-dialog.component';

@Component({
  selector: 'app-inventory-list',
  imports: [ReactiveFormsModule, DatePipe, MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule,
    MatCheckboxModule, MatButtonModule, MatIconModule, MatCardModule, MatProgressBarModule, MatTooltipModule,
    StatusChipComponent],
  templateUrl: './inventory-list.component.html',
})
export class InventoryListComponent implements OnInit {
  private readonly service = inject(InventoryService);
  private readonly dialog = inject(MatDialog);

  readonly columns = ['sku', 'product', 'quantity', 'minStock', 'status', 'updated', 'actions'];
  readonly page = signal<Page<Inventory> | null>(null);
  readonly loading = signal(false);
  readonly search = new FormControl('', { nonNullable: true });
  readonly lowStock = new FormControl(false, { nonNullable: true });
  pageIndex = 0;
  size = 10;

  ngOnInit(): void {
    this.search.valueChanges.pipe(debounceTime(350)).subscribe(() => this.reload());
    this.lowStock.valueChanges.subscribe(() => this.reload());
    this.load();
  }

  reload(): void {
    this.pageIndex = 0;
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.service
      .search(this.search.value, this.lowStock.value, { page: this.pageIndex, size: this.size })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((p) => this.page.set(p));
  }

  onPage(e: PageEvent): void {
    this.pageIndex = e.pageIndex;
    this.size = e.pageSize;
    this.load();
  }

  adjust(item: Inventory): void {
    this.dialog
      .open(StockAdjustDialogComponent, { data: item, width: '480px' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.load());
  }
}
