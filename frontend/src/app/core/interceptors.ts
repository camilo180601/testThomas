import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ApiError } from './models';
import { AuthService } from './services/auth.service';
import { NotificationService } from './services/notification.service';

/** Adjunta el JWT a las peticiones del API. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token;
  if (token && req.url.startsWith('/api') && !req.url.startsWith('/api/auth')) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }
  return next(req);
};

/** Muestra los errores del API y cierra la sesión cuando el token deja de ser válido. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const notify = inject(NotificationService);
  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      const body = err.error as ApiError | null;
      if (err.status === 401 && !req.url.includes('/auth/login')) {
        notify.error('La sesión expiró, inicie sesión nuevamente');
        auth.logout();
      } else if (err.status === 0) {
        notify.error('No hay conexión con el servidor');
      } else {
        const fields = body?.fieldErrors ? Object.values(body.fieldErrors).join('. ') : '';
        notify.error([body?.message ?? 'Error inesperado', fields].filter(Boolean).join(': '));
      }
      return throwError(() => err);
    }),
  );
};
