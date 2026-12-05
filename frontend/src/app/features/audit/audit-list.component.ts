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
  template: `
    <div class="page-header"><h1>Auditoría</h1></div>
    <form class="filters" [formGroup]="filters">
      <mat-form-field>
        <mat-label>Usuario</mat-label>
        <input matInput formControlName="username" />
      </mat-form-field>
      <mat-form-field>
        <mat-label>Entidad</mat-label>
        <mat-select formControlName="entity">
          <mat-option value="">Todas</mat-option>
          @for (e of entities; track e) { <mat-option [value]="e">{{ e }}</mat-option> }
        </mat-select>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Acción</mat-label>
        <mat-select formControlName="action">
          <mat-option value="">Todas</mat-option>
          @for (a of actions; track a) { <mat-option [value]="a">{{ a }}</mat-option> }
        </mat-select>
      </mat-form-field>
    </form>
    <mat-card class="table-card">
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      <table mat-table [dataSource]="page()?.content ?? []" class="full">
        <ng-container matColumnDef="time">
          <th mat-header-cell *matHeaderCellDef>Fecha</th>
          <td mat-cell *matCellDef="let a">{{ a.eventTime | date: 'medium' }}</td>
        </ng-container>
        <ng-container matColumnDef="user">
          <th mat-header-cell *matHeaderCellDef>Usuario</th>
          <td mat-cell *matCellDef="let a">{{ a.username }}<div class="muted">{{ a.ipAddress }}</div></td>
        </ng-container>
        <ng-container matColumnDef="action">
          <th mat-header-cell *matHeaderCellDef>Acción</th>
          <td mat-cell *matCellDef="let a">{{ a.action }}</td>
        </ng-container>
        <ng-container matColumnDef="entity">
          <th mat-header-cell *matHeaderCellDef>Entidad</th>
          <td mat-cell *matCellDef="let a">{{ a.entityName }} @if (a.entityId) { #{{ a.entityId }} }</td>
        </ng-container>
        <ng-container matColumnDef="result">
          <th mat-header-cell *matHeaderCellDef>Resultado</th>
          <td mat-cell *matCellDef="let a">
            <span class="chip" [class.ok]="a.success" [class.bad]="!a.success">{{ a.success ? 'OK' : 'Fallido' }}</span>
          </td>
        </ng-container>
        <ng-container matColumnDef="details">
          <th mat-header-cell *matHeaderCellDef>Detalle</th>
          <td mat-cell *matCellDef="let a" class="details" [matTooltip]="a.details">{{ a.details }}</td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>
      </table>
      <mat-paginator [length]="page()?.totalElements ?? 0" [pageSize]="size" [pageIndex]="pageIndex"
                     [pageSizeOptions]="[20, 50, 100]" (page)="onPage($event)" />
    </mat-card>
  `,
  styles: `.details { max-width: 420px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: monospace; font-size: 12px; }`,
})
export class AuditListComponent implements OnInit {
  private readonly service = inject(AuditService);

  readonly entities = ['USER', 'PRODUCT', 'INVENTORY', 'ORDER', 'DISCOUNT_SETTINGS'];
  readonly actions = ['LOGIN', 'LOGIN_FAILED', 'REGISTER', 'CREATE', 'CREATE_RANDOM', 'UPDATE', 'UPDATE_STATUS',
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
