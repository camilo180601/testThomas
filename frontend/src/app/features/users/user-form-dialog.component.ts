import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { finalize } from 'rxjs';
import { Role, User, UserRequest } from '../../core/models';
import { UserService } from '../../core/services/api.services';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-user-form-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatButtonModule, MatSlideToggleModule],
  templateUrl: './user-form-dialog.component.html',
})
export class UserFormDialogComponent {
  readonly user = inject<User | undefined>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<UserFormDialogComponent>);
  private readonly service = inject(UserService);
  private readonly notify = inject(NotificationService);
  readonly saving = signal(false);

  readonly form = inject(FormBuilder).nonNullable.group({
    username: [
      { value: this.user?.username ?? '', disabled: !!this.user },
      [Validators.required, Validators.minLength(3), Validators.maxLength(50), Validators.pattern(/^[a-zA-Z0-9._-]+$/)],
    ],
    fullName: [this.user?.fullName ?? '', [Validators.required, Validators.maxLength(120)]],
    email: [this.user?.email ?? '', [Validators.required, Validators.email]],
    password: ['', this.user ? [Validators.minLength(8)] : [Validators.required, Validators.minLength(8)]],
    role: [(this.user?.role ?? 'CUSTOMER') as Role, Validators.required],
    active: [this.user?.active ?? true],
  });

  save(): void {
    const v = this.form.getRawValue();
    const body: UserRequest = { ...v, password: v.password || null };
    this.saving.set(true);
    const req$ = this.user ? this.service.update(this.user.id, body) : this.service.create(body);
    req$.pipe(finalize(() => this.saving.set(false))).subscribe(() => {
      this.notify.success('Usuario guardado');
      this.ref.close(true);
    });
  }
}
