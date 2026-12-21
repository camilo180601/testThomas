import { HttpClient, provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { errorInterceptor, refreshInterceptor } from './interceptors';
import { NotificationService } from './services/notification.service';

const unauthorized = { status: 401, statusText: 'Unauthorized' };
const renewed = { expiresAt: '2030-01-01T00:00:00Z', user: { id: 1, username: 'ana', role: 'CUSTOMER' } };

describe('refreshInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let notify: { error: ReturnType<typeof vi.fn> };
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    notify = { error: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withXhr(), withInterceptors([errorInterceptor, refreshInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: NotificationService, useValue: notify },
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    ctrl.verify();
    document.cookie = 'XSRF-TOKEN=; max-age=0';
  });

  it('renueva la sesión y repite la petición sin que el usuario lo note', () => {
    const next = vi.fn();
    http.get('/api/products').subscribe(next);
    ctrl.expectOne('/api/products').flush(null, unauthorized);
    ctrl.expectOne('/api/auth/refresh').flush(renewed);
    ctrl.expectOne('/api/products').flush(['ok']);
    expect(next).toHaveBeenCalledWith(['ok']);
    expect(notify.error).not.toHaveBeenCalled();
  });

  it('varias peticiones vencidas comparten una sola renovación', () => {
    http.get('/api/products').subscribe();
    http.get('/api/orders').subscribe();
    ctrl.expectOne('/api/products').flush(null, unauthorized);
    ctrl.expectOne('/api/orders').flush(null, unauthorized);
    ctrl.expectOne('/api/auth/refresh').flush(renewed);
    ctrl.expectOne('/api/products').flush([]);
    ctrl.expectOne('/api/orders').flush([]);
  });

  it('vuelve al login cuando la sesión no se puede renovar', () => {
    http.get('/api/products').subscribe({ error: () => undefined });
    ctrl.expectOne('/api/products').flush(null, unauthorized);
    ctrl.expectOne('/api/auth/refresh').flush(null, unauthorized);
    expect(notify.error).toHaveBeenCalledExactlyOnceWith('La sesión expiró, inicie sesión nuevamente');
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('un fallo de red al renovar no cierra la sesión', () => {
    http.get('/api/products').subscribe({ error: () => undefined });
    ctrl.expectOne('/api/products').flush(null, unauthorized);
    ctrl.expectOne('/api/auth/refresh').error(new ProgressEvent('error'), { status: 0 });
    expect(notify.error).toHaveBeenCalledExactlyOnceWith('No hay conexión con el servidor');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('no intenta renovar cuando fallan las credenciales del login', () => {
    http.post('/api/auth/login', {}).subscribe({ error: () => undefined });
    ctrl.expectOne('/api/auth/login').flush({ message: 'Usuario o contraseña incorrectos' }, unauthorized);
    expect(notify.error).toHaveBeenCalledWith('Usuario o contraseña incorrectos');
  });

  it('Angular reenvía el token CSRF de la cookie en las escrituras', () => {
    document.cookie = 'XSRF-TOKEN=abc';
    http.post('/api/orders', {}).subscribe();
    const req = ctrl.expectOne('/api/orders').request;
    expect(req.headers.get('X-XSRF-TOKEN')).toBe('abc');
    expect(req.headers.has('Authorization')).toBe(false);
  });
});
