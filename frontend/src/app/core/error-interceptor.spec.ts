import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from './interceptors';
import { AuthService } from './services/auth.service';
import { NotificationService } from './services/notification.service';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let notify: { error: ReturnType<typeof vi.fn> };
  let endSession: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    notify = { error: vi.fn() };
    endSession = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { endSession } },
        { provide: NotificationService, useValue: notify },
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
  });

  const call = (url: string) => http.get(url).subscribe({ error: () => undefined });

  it('cierra la sesión cuando el API responde 401', () => {
    call('/api/products');
    ctrl.expectOne('/api/products').flush({ message: 'x' }, { status: 401, statusText: 'Unauthorized' });
    expect(endSession).toHaveBeenCalled();
    expect(notify.error).toHaveBeenCalledWith('La sesión expiró, inicie sesión nuevamente');
  });

  it('muestra el mensaje y los errores de campo del backend', () => {
    call('/api/orders');
    ctrl.expectOne('/api/orders').flush(
      { status: 400, message: 'Datos de entrada inválidos', fieldErrors: { items: 'Requerido' } },
      { status: 400, statusText: 'Bad Request' },
    );
    expect(notify.error).toHaveBeenCalledWith('Datos de entrada inválidos: Requerido');
    expect(endSession).not.toHaveBeenCalled();
  });

  it('avisa cuando no hay conexión con el servidor', () => {
    call('/api/orders');
    ctrl.expectOne('/api/orders').error(new ProgressEvent('error'), { status: 0 });
    expect(notify.error).toHaveBeenCalledWith('No hay conexión con el servidor');
  });
});
