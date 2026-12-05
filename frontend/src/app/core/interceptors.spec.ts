import { HttpClient, provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { authInterceptor } from './interceptors';
import { AuthService } from './services/auth.service';

describe('authInterceptor', () => {
    let http: HttpClient;
    let ctrl: HttpTestingController;
    let token: string | null;

    beforeEach(() => {
        token = 'abc';
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(withXhr(), withInterceptors([authInterceptor])),
                provideHttpClientTesting(),
                provideRouter([]),
                { provide: AuthService, useValue: { get token() { return token; } } },
            ],
        });
        http = TestBed.inject(HttpClient);
        ctrl = TestBed.inject(HttpTestingController);
    });

    afterEach(() => ctrl.verify());

    it('agrega el token Bearer a las peticiones del API', () => {
        http.get('/api/products').subscribe();
        expect(ctrl.expectOne('/api/products').request.headers.get('Authorization')).toBe('Bearer abc');
    });

    it('no envía el token a los endpoints de autenticación', () => {
        http.post('/api/auth/login', {}).subscribe();
        expect(ctrl.expectOne('/api/auth/login').request.headers.has('Authorization')).toBe(false);
    });

    it('no agrega cabecera sin sesión', () => {
        token = null;
        http.get('/api/products').subscribe();
        expect(ctrl.expectOne('/api/products').request.headers.has('Authorization')).toBe(false);
    });
});
