import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let login: ReturnType<typeof vi.fn>;

  function create(): LoginComponent {
    login = vi.fn(() => of({}));
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: { login } }],
    });
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('no envía el formulario incompleto', () => {
    const c = create();
    c.submit();
    expect(login).not.toHaveBeenCalled();
  });

  it('inicia sesión y navega al dashboard', () => {
    const c = create();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    c.form.setValue({ username: 'admin', password: 'Admin123*' });
    c.submit();
    expect(login).toHaveBeenCalledWith({ username: 'admin', password: 'Admin123*' });
    expect(navigate).toHaveBeenCalledWith(['/dashboard']);
    expect(c.loading()).toBe(false);
  });
});
