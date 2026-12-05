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
  template: `
    <h2 mat-dialog-title>{{ user ? 'Editar usuario' : 'Nuevo usuario' }}</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="form-grid" id="userForm" (ngSubmit)="save()">
        <mat-form-field>
          <mat-label>Usuario</mat-label>
          <input matInput formControlName="username" />
          @if (form.controls.username.invalid) { <mat-error>3 a 50 caracteres: letras, números, . _ -</mat-error> }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Rol</mat-label>
          <mat-select formControlName="role">
            <mat-option value="CUSTOMER">Cliente</mat-option>
            <mat-option value="ADMIN">Administrador</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field class="full-row">
          <mat-label>Nombre completo</mat-label>
          <input matInput formControlName="fullName" />
        </mat-form-field>
        <mat-form-field class="full-row">
          <mat-label>Correo</mat-label>
          <input matInput type="email" formControlName="email" />
          @if (form.controls.email.invalid) { <mat-error>Correo inválido</mat-error> }
        </mat-form-field>
        <mat-form-field class="full-row">
          <mat-label>{{ user ? 'Nueva contraseña (opcional)' : 'Contraseña' }}</mat-label>
          <input matInput type="password" formControlName="password" autocomplete="new-password" />
          @if (form.controls.password.invalid) { <mat-error>Mínimo 8 caracteres</mat-error> }
        </mat-form-field>
        <mat-slide-toggle formControlName="active">Activo</mat-slide-toggle>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      <button mat-flat-button type="submit" form="userForm" [disabled]="form.invalid || saving()">Guardar</button>
    </mat-dialog-actions>
  `,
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
