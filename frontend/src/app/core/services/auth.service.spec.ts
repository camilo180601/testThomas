import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthResponse, User } from '../models';
import { AuthService } from './auth.service';

const user = (role: 'ADMIN' | 'CUSTOMER'): User => ({
  id: 1, username: 'ana', email: 'a@x.com', fullName: 'Ana', role, active: true,
});
const response = (role: 'ADMIN' | 'CUSTOMER'): AuthResponse => ({ expiresAt: '2030-01-01T00:00:00Z', user: user(role) });
const unauthorized = { status: 401, statusText: 'Unauthorized' };

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  function login(role: 'ADMIN' | 'CUSTOMER' = 'CUSTOMER'): void {
    service.login({ username: 'ana', password: 'x' }).subscribe();
    http.expectOne('/api/auth/login').flush(response(role));
  }

  it('mantiene la sesión solo en memoria, sin guardar nada en localStorage', () => {
    login();
    expect(service.isAuthenticated()).toBe(true);
    expect(service.isAdmin()).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it('identifica administradores', () => {
    login('ADMIN');
    expect(service.isAdmin()).toBe(true);
  });

  it('restaura la sesión al recargar y elimina el token de versiones anteriores', () => {
    localStorage.setItem('ecommerce.session', '{"token":"viejo"}');
    service.restore().subscribe();
    http.expectOne('/api/users/me').flush(user('ADMIN'));
    expect(service.isAdmin()).toBe(true);
    expect(localStorage.length).toBe(0);
  });

  it('arranca sin sesión si el servidor no la reconoce', () => {
    const done = vi.fn();
    service.restore().subscribe(done);
    http.expectOne('/api/users/me').flush(null, unauthorized);
    expect(done).toHaveBeenCalled();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('comparte una única renovación entre peticiones simultáneas', () => {
    const done = vi.fn();
    service.refresh().subscribe(done);
    service.refresh().subscribe(done);
    http.expectOne('/api/auth/refresh').flush(response('CUSTOMER'));
    expect(done).toHaveBeenCalledTimes(2);

    service.refresh().subscribe();
    http.expectOne('/api/auth/refresh').flush(response('CUSTOMER'));
  });

  it('cierra la sesión en el servidor y redirige al login', () => {
    login();
    service.logout();
    http.expectOne('/api/auth/logout').flush(null);
    expect(service.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('no aparenta haber cerrado sesión si el servidor falla', () => {
    login();
    service.logout();
    http.expectOne('/api/auth/logout').error(new ProgressEvent('error'));
    expect(service.isAuthenticated()).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });
});
