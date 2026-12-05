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

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule,
    MatIconModule, MatProgressBarModule],
  template: `
    <mat-card>
      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
      <mat-card-header>
        <mat-card-title class="title"><mat-icon>storefront</mat-icon> Iniciar sesión</mat-card-title>
      </mat-card-header>
      <mat-card-content>
        <form [formGroup]="form" (ngSubmit)="submit()">
          <mat-form-field>
            <mat-label>Usuario</mat-label>
            <input matInput formControlName="username" autocomplete="username" />
            @if (form.controls.username.hasError('required')) { <mat-error>Requerido</mat-error> }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Contraseña</mat-label>
            <input matInput [type]="hide() ? 'password' : 'text'" formControlName="password"
                   autocomplete="current-password" />
            <button mat-icon-button matSuffix type="button" (click)="hide.set(!hide())">
              <mat-icon>{{ hide() ? 'visibility' : 'visibility_off' }}</mat-icon>
            </button>
            @if (form.controls.password.hasError('required')) { <mat-error>Requerido</mat-error> }
          </mat-form-field>
          <button mat-flat-button type="submit" [disabled]="form.invalid || loading()">Ingresar</button>
        </form>
        <div class="footer">¿No tiene cuenta? <a routerLink="/register">Regístrese</a></div>
        <div class="hint">
          Demo — admin: <b>admin / Admin123*</b><br />
          Cliente frecuente: <b>ana.gomez / Cliente123*</b>
        </div>
      </mat-card-content>
    </mat-card>
  `,
  styleUrl: './auth-layout.scss',
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly hide = signal(true);
  readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  submit(): void {
    if (this.form.invalid) {
      return;
    }
    this.loading.set(true);
    this.auth
      .login(this.form.getRawValue())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe(() => this.router.navigate(['/dashboard']));
  }
}
