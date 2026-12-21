import { HttpClient, HttpContext, HttpContextToken } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, map, Observable, of, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse, LoginRequest, RegisterRequest, User } from '../models';

/** Marca peticiones cuyo error no debe notificarse al usuario (restaurar o renovar la sesión). */
export const SILENT = new HttpContextToken<boolean>(() => false);

/**
 * La sesión vive en cookies HttpOnly que administra el backend: aquí nunca hay tokens, solo los datos del usuario
 * en memoria. Al recargar la página se recuperan con `restore()`.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly currentUser = signal<User | null>(null);
  private refreshing: Observable<void> | null = null;

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.user() !== null);
  readonly isAdmin = computed(() => this.user()?.role === 'ADMIN');

  /** Se ejecuta al arrancar la aplicación, antes de evaluar los guards. */
  restore(): Observable<void> {
    localStorage.removeItem('ecommerce.session'); // token que guardaban las versiones anteriores
    return this.http.get<User>(`${environment.apiUrl}/users/me`, { context: silent() }).pipe(
      tap((user) => this.currentUser.set(user)),
      map(() => undefined),
      catchError(() => of(undefined)),
    );
  }

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/login`, request)
      .pipe(tap((res) => this.currentUser.set(res.user)));
  }

  /** Renueva las cookies. Las peticiones que fallan a la vez comparten una única renovación. */
  refresh(): Observable<void> {
    this.refreshing ??= this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/refresh`, null, { context: silent() })
      .pipe(
        tap((res) => this.currentUser.set(res.user)),
        map(() => undefined),
        finalize(() => (this.refreshing = null)),
        shareReplay(1),
      );
    return this.refreshing;
  }

  register(request: RegisterRequest): Observable<User> {
    return this.http.post<User>(`${environment.apiUrl}/auth/register`, request);
  }

  /** Si el servidor no responde la sesión sigue abierta: JavaScript no puede borrar las cookies HttpOnly. */
  logout(): void {
    this.http.post<void>(`${environment.apiUrl}/auth/logout`, null).subscribe({
      next: () => this.endSession(),
      error: () => undefined, // el interceptor ya notificó el error
    });
  }

  /** Descarta el usuario en memoria y vuelve al login. */
  endSession(): void {
    this.currentUser.set(null);
    this.router.navigate(['/login']);
  }
}

function silent(): HttpContext {
  return new HttpContext().set(SILENT, true);
}
