import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { ApiError } from './models';
import { AuthService, SILENT } from './services/auth.service';
import { NotificationService } from './services/notification.service';

/** Cuando el token de acceso vence (401) renueva la sesión y repite la petición una sola vez. */
export const refreshInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || req.url.includes('/auth/')) {
        return throwError(() => err);
      }
      return auth.refresh().pipe(
        // 401 al renovar = sesión terminada; otro error (p. ej. sin red) se informa tal cual
        catchError((refreshErr: HttpErrorResponse) => throwError(() => (refreshErr.status === 401 ? err : refreshErr))),
        switchMap(() => next(req)),
      );
    }),
  );
};

/** Muestra los errores del API y vuelve al login cuando la sesión ya no se puede renovar. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const notify = inject(NotificationService);
  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (req.context.get(SILENT)) {
        return throwError(() => err);
      }
      const body = err.error as ApiError | null;
      if (err.status === 401 && !req.url.includes('/auth/login')) {
        notify.error('La sesión expiró, inicie sesión nuevamente');
        auth.endSession();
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
