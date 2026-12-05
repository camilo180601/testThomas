import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { debounceTime, filter, finalize, switchMap } from 'rxjs';
import { Page, Role, User } from '../../core/models';
import { UserService } from '../../core/services/api.services';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { confirm } from '../../shared/confirm-dialog.component';
import { StatusChipComponent } from '../../shared/status-chip.component';
import { UserFormDialogComponent } from './user-form-dialog.component';

@Component({
  selector: 'app-user-list',
  imports: [ReactiveFormsModule, DatePipe, MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatButtonModule, MatIconModule, MatCardModule, MatMenuModule, MatProgressBarModule,
    StatusChipComponent],
  template: `
    <div class="page-header">
      <h1>Usuarios</h1>
      <button mat-flat-button (click)="openForm()"><mat-icon>person_add</mat-icon> Nuevo usuario</button>
    </div>
    <div class="filters">
      <mat-form-field>
        <mat-label>Buscar (usuario, nombre, correo)</mat-label>
        <input matInput [formControl]="search" />
        <mat-icon matSuffix>search</mat-icon>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Rol</mat-label>
        <mat-select [formControl]="role">
          <mat-option [value]="null">Todos</mat-option>
          <mat-option value="ADMIN">Administrador</mat-option>
          <mat-option value="CUSTOMER">Cliente</mat-option>
        </mat-select>
      </mat-form-field>
    </div>
    <mat-card class="table-card">
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      <table mat-table [dataSource]="page()?.content ?? []" class="full">
        <ng-container matColumnDef="username">
          <th mat-header-cell *matHeaderCellDef>Usuario</th>
          <td mat-cell *matCellDef="let u">{{ u.username }}</td>
        </ng-container>
        <ng-container matColumnDef="fullName">
          <th mat-header-cell *matHeaderCellDef>Nombre</th>
          <td mat-cell *matCellDef="let u">{{ u.fullName }}<div class="muted">{{ u.email }}</div></td>
        </ng-container>
        <ng-container matColumnDef="role">
          <th mat-header-cell *matHeaderCellDef>Rol</th>
          <td mat-cell *matCellDef="let u">{{ u.role === 'ADMIN' ? 'Administrador' : 'Cliente' }}</td>
        </ng-container>
        <ng-container matColumnDef="active">
          <th mat-header-cell *matHeaderCellDef>Estado</th>
          <td mat-cell *matCellDef="let u"><app-status-chip [status]="u.active ? 'ACTIVE' : 'INACTIVE'" /></td>
        </ng-container>
        <ng-container matColumnDef="createdAt">
          <th mat-header-cell *matHeaderCellDef>Creado</th>
          <td mat-cell *matCellDef="let u">{{ u.createdAt | date: 'mediumDate' }}</td>
        </ng-container>
        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let u">
            <button mat-icon-button [matMenuTriggerFor]="menu" aria-label="Acciones"><mat-icon>more_vert</mat-icon></button>
            <mat-menu #menu="matMenu">
              <button mat-menu-item (click)="openForm(u)"><mat-icon>edit</mat-icon> Editar</button>
              @if (u.username !== auth.user()?.username) {
                <button mat-menu-item (click)="toggle(u)">
                  <mat-icon>{{ u.active ? 'block' : 'check_circle' }}</mat-icon> {{ u.active ? 'Desactivar' : 'Activar' }}
                </button>
                <button mat-menu-item (click)="remove(u)"><mat-icon>delete</mat-icon> Eliminar</button>
              }
            </mat-menu>
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns"></tr>
      </table>
      <mat-paginator [length]="page()?.totalElements ?? 0" [pageSize]="size" [pageIndex]="pageIndex"
                     [pageSizeOptions]="[10, 25, 50]" (page)="onPage($event)" />
    </mat-card>
  `,
})
export class UserListComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly service = inject(UserService);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotificationService);

  readonly columns = ['username', 'fullName', 'role', 'active', 'createdAt', 'actions'];
  readonly page = signal<Page<User> | null>(null);
  readonly loading = signal(false);
  readonly search = new FormControl('', { nonNullable: true });
  readonly role = new FormControl<Role | null>(null);
  pageIndex = 0;
  size = 10;

  ngOnInit(): void {
    this.search.valueChanges.pipe(debounceTime(350)).subscribe(() => this.reload());
    this.role.valueChanges.subscribe(() => this.reload());
    this.load();
  }

  reload(): void {
    this.pageIndex = 0;
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.service
      .search(this.search.value, this.role.value, { page: this.pageIndex, size: this.size })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((p) => this.page.set(p));
  }

  onPage(e: PageEvent): void {
    this.pageIndex = e.pageIndex;
    this.size = e.pageSize;
    this.load();
  }

  openForm(user?: User): void {
    this.dialog
      .open(UserFormDialogComponent, { data: user, width: '560px' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.load());
  }

  toggle(u: User): void {
    this.service.setActive(u.id, !u.active).subscribe(() => {
      this.notify.success(`Usuario ${u.active ? 'desactivado' : 'activado'}`);
      this.load();
    });
  }

  remove(u: User): void {
    confirm(this.dialog, { title: 'Eliminar usuario', message: `¿Eliminar a ${u.fullName}?`, confirmText: 'Eliminar' })
      .pipe(filter(Boolean), switchMap(() => this.service.delete(u.id)))
      .subscribe(() => {
        this.notify.success('Usuario eliminado');
        this.load();
      });
  }
}
