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
  templateUrl: './user-list.component.html',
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
