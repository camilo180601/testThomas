import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthResponse } from '../models';
import { AuthService } from './auth.service';

const future = () => new Date(Date.now() + 3600000).toISOString();

const response = (role: 'ADMIN' | 'CUSTOMER', expiresAt = future()): AuthResponse => ({
    token: 'jwt-token',
    tokenType: 'Bearer',
    expiresAt,
    user: { id: 1, username: 'ana', email: 'a@x.com', fullName: 'Ana', role, active: true },
});

describe('AuthService', () => {
    let service: AuthService;
    let http: HttpTestingController;

    function setup(): void {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(withXhr()), provideHttpClientTesting(), provideRouter([])],
        });
        service = TestBed.inject(AuthService);
        http = TestBed.inject(HttpTestingController);
    }

    beforeEach(() => localStorage.clear());
    afterEach(() => http.verify());

    it('guarda la sesión al iniciar sesión', () => {
        setup();
        service.login({ username: 'ana', password: 'x' }).subscribe();
        const req = http.expectOne('/api/auth/login');
        expect(req.request.method).toBe('POST');
        req.flush(response('CUSTOMER'));

        expect(service.isAuthenticated()).toBe(true);
        expect(service.isAdmin()).toBe(false);
        expect(service.token).toBe('jwt-token');
        expect(localStorage.getItem('ecommerce.session')).toContain('jwt-token');
    });

    it('identifica administradores', () => {
        setup();
        service.login({ username: 'admin', password: 'x' }).subscribe();
        http.expectOne('/api/auth/login').flush(response('ADMIN'));
        expect(service.isAdmin()).toBe(true);
    });

    it('cierra sesión y redirige al login', () => {
        setup();
        const router = TestBed.inject(Router);
        vi.spyOn(router, 'navigate').mockResolvedValue(true);
        service.login({ username: 'ana', password: 'x' }).subscribe();
        http.expectOne('/api/auth/login').flush(response('CUSTOMER'));

        service.logout();

        expect(service.isAuthenticated()).toBe(false);
        expect(localStorage.getItem('ecommerce.session')).toBeNull();
        expect(router.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('no restaura una sesión expirada', () => {
        const expired = response('CUSTOMER', new Date(Date.now() - 1000).toISOString());
        localStorage.setItem('ecommerce.session', JSON.stringify(expired));
        setup();
        expect(service.isAuthenticated()).toBe(false);
        expect(service.token).toBeNull();
    });
});
