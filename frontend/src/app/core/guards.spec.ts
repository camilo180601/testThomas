import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, RouterStateSnapshot, UrlTree } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './guards';
import { AuthService } from './services/auth.service';

describe('guards', () => {
    const run = (guard: typeof authGuard) => TestBed.runInInjectionContext(() => guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));

    function setup(authenticated: boolean, admin: boolean): void {
        TestBed.configureTestingModule({
            providers: [provideRouter([]), { provide: AuthService, useValue: { isAuthenticated: () => authenticated, isAdmin: () => admin } }],
        });
    }

    it('authGuard redirige al login sin sesión', () => {
        setup(false, false);
        expect((run(authGuard) as UrlTree).toString()).toBe('/login');
    });

    it('authGuard permite el acceso con sesión', () => {
        setup(true, false);
        expect(run(authGuard)).toBe(true);
    });

    it('adminGuard bloquea a los clientes', () => {
        setup(true, false);
        expect((run(adminGuard) as UrlTree).toString()).toBe('/dashboard');
    });

    it('adminGuard permite a los administradores', () => {
        setup(true, true);
        expect(run(adminGuard)).toBe(true);
    });

    it('guestGuard envía al dashboard a usuarios autenticados', () => {
        setup(true, false);
        expect((run(guestGuard) as UrlTree).toString()).toBe('/dashboard');
    });
});
