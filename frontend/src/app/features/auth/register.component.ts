import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule,
    MatIconModule, MatProgressBarModule],
  template: `
    <mat-card>
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      <mat-card-header>
        <mat-card-title class="title"><mat-icon>person_add</mat-icon> Crear cuenta</mat-card-title>
      </mat-card-header>
      <mat-card-content>
        <form [formGroup]="form" (ngSubmit)="submit()">
          <mat-form-field>
            <mat-label>Nombre completo</mat-label>
            <input matInput formControlName="fullName" />
            @if (form.controls.fullName.invalid) { <mat-error>Requerido</mat-error> }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Usuario</mat-label>
            <input matInput formControlName="username" autocomplete="username" />
            @if (form.controls.username.invalid) { <mat-error>3 a 50 caracteres: letras, números, . _ -</mat-error> }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Correo</mat-label>
            <input matInput type="email" formControlName="email" />
            @if (form.controls.email.invalid) { <mat-error>Correo inválido</mat-error> }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Contraseña</mat-label>
            <input matInput type="password" formControlName="password" autocomplete="new-password" />
            @if (form.controls.password.invalid) { <mat-error>Mínimo 8 caracteres</mat-error> }
          </mat-form-field>
          <button mat-flat-button type="submit" [disabled]="form.invalid || loading()">Registrarme</button>
        </form>
        <div class="footer">¿Ya tiene cuenta? <a routerLink="/login">Inicie sesión</a></div>
      </mat-card-content>
    </mat-card>
  `,
  styleUrl: './auth-layout.scss',
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  readonly loading = signal(false);
  readonly form = inject(FormBuilder).nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(120)]],
    username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50), Validators.pattern(/^[a-zA-Z0-9._-]+$/)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
  });

  submit(): void {
    if (this.form.invalid) {
      return;
    }
    this.loading.set(true);
    this.auth
      .register(this.form.getRawValue())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe(() => {
        this.notify.success('Cuenta creada. Ya puede iniciar sesión');
        this.router.navigate(['/login']);
      });
  }
}
