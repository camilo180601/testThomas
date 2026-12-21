import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, finalize } from 'rxjs';
import { AuditLog, Page } from '../../core/models';
import { AuditService } from '../../core/services/api.services';

@Component({
  selector: 'app-audit-list',
  imports: [ReactiveFormsModule, DatePipe, MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatCardModule, MatIconModule, MatProgressBarModule, MatTooltipModule],
  templateUrl: './audit-list.component.html',
  styleUrl: './audit-list.component.scss',
})
export class AuditListComponent implements OnInit {
  private readonly service = inject(AuditService);

  readonly entities = ['USER', 'PRODUCT', 'INVENTORY', 'ORDER', 'DISCOUNT_SETTINGS'];
  readonly actions = ['LOGIN', 'LOGIN_FAILED', 'LOGOUT', 'REFRESH_REUSED', 'REGISTER', 'CREATE', 'CREATE_RANDOM', 'UPDATE', 'UPDATE_STATUS',
    'ADJUST_STOCK', 'CANCEL', 'DELETE'];
  readonly columns = ['time', 'user', 'action', 'entity', 'result', 'details'];
  readonly page = signal<Page<AuditLog> | null>(null);
  readonly loading = signal(false);
  readonly filters = inject(FormBuilder).nonNullable.group({ username: [''], entity: [''], action: [''] });
  pageIndex = 0;
  size = 20;

  ngOnInit(): void {
    this.filters.valueChanges.pipe(debounceTime(350)).subscribe(() => {
      this.pageIndex = 0;
      this.load();
    });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.service
      .search(this.filters.getRawValue(), { page: this.pageIndex, size: this.size })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((p) => this.page.set(p));
  }

  onPage(e: PageEvent): void {
    this.pageIndex = e.pageIndex;
    this.size = e.pageSize;
    this.load();
  }
}
