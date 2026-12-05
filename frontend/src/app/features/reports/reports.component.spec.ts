import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { TopCustomer, TopProduct } from '../../core/models';
import { ReportService } from '../../core/services/api.services';
import { ReportsComponent } from './reports.component';

describe('ReportsComponent', () => {
  const top: TopProduct[] = [
    { productId: 1, sku: 'A', name: 'A', category: 'X', unitsSold: 8, revenue: 100 },
    { productId: 2, sku: 'B', name: 'B', category: 'X', unitsSold: 3, revenue: 50 },
  ];
  const customers = [{ customerId: 1, username: 'ana', orderCount: 4, frequent: true }] as TopCustomer[];

  function create(): ReportsComponent {
    TestBed.configureTestingModule({
      imports: [ReportsComponent],
      providers: [
        {
          provide: ReportService,
          useValue: {
            topProducts: () => of(top),
            topCustomers: () => of(customers),
            activeProducts: () => of([]),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(ReportsComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('carga los tres reportes y escala el gráfico al máximo vendido', () => {
    const c = create();
    expect(c.topProducts()).toEqual(top);
    expect(c.topCustomers()).toEqual(customers);
    expect(c.activeProducts()).toEqual([]);
    expect(c.maxUnits()).toBe(8);
  });

  it('descarga el reporte como CSV', () => {
    const c = create();
    const createUrl = vi.fn(() => 'blob:url');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    c.download('top', top);

    expect(createUrl).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalled();
    expect(revoke).toHaveBeenCalledWith('blob:url');
  });
});
