import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { Product } from '../../core/models';
import { ProductService } from '../../core/services/api.services';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { ProductListComponent } from './product-list.component';

describe('ProductListComponent', () => {
  const p = { id: 3, name: 'Mouse', active: true, price: 10, stock: 5 } as Product;
  let service: Record<string, ReturnType<typeof vi.fn>>;
  let notify: { success: ReturnType<typeof vi.fn> };

  function create(isAdmin: boolean): ProductListComponent {
    service = {
      search: vi.fn(() => of({ content: [p], page: 0, size: 10, totalElements: 1, totalPages: 1 })),
      categories: vi.fn(() => of(['Tecnología'])),
      setActive: vi.fn(() => of(p)),
      delete: vi.fn(() => of(undefined)),
    };
    notify = { success: vi.fn() };
    TestBed.configureTestingModule({
      imports: [ProductListComponent],
      providers: [
        { provide: ProductService, useValue: service },
        { provide: AuthService, useValue: { isAdmin: signal(isAdmin) } },
        { provide: NotificationService, useValue: notify },
        { provide: MatDialog, useValue: { open: vi.fn(() => ({ afterClosed: () => of(true) })) } },
      ],
    });
    const fixture = TestBed.createComponent(ProductListComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('el cliente solo ve productos activos y sin columna de acciones', () => {
    const c = create(false);
    expect(service['search']).toHaveBeenCalledWith(
      expect.objectContaining({ active: true }),
      { page: 0, size: 10, sort: 'name,asc' },
    );
    expect(c.columns()).not.toContain('actions');
    expect(c.page()?.content).toEqual([p]);
    expect(c.categories()).toEqual(['Tecnología']);
  });

  it('el administrador ve acciones y puede filtrar por estado', () => {
    const c = create(true);
    expect(c.columns()).toContain('actions');
    expect(service['search']).toHaveBeenCalledWith(expect.objectContaining({ active: null }), expect.any(Object));
  });

  it('pagina y ordena', () => {
    const c = create(true);
    c.onPage({ pageIndex: 2, pageSize: 25, length: 100 });
    expect(service['search']).toHaveBeenLastCalledWith(expect.any(Object), { page: 2, size: 25, sort: 'name,asc' });
    c.onSort({ active: 'price', direction: 'desc' });
    expect(service['search']).toHaveBeenLastCalledWith(expect.any(Object), { page: 2, size: 25, sort: 'price,desc' });
  });

  it('activa/desactiva y elimina con confirmación', () => {
    const c = create(true);
    c.toggle(p);
    expect(service['setActive']).toHaveBeenCalledWith(3, false);
    c.remove(p);
    expect(service['delete']).toHaveBeenCalledWith(3);
    expect(notify.success).toHaveBeenCalledWith('Producto eliminado');
  });
});
