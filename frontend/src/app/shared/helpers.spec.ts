import { Product } from '../core/models';
import { toInputDateTime } from '../features/discounts/discount-settings.component';
import { cartSubtotal } from '../features/orders/order-create.component';
import { toCsv } from '../features/reports/reports.component';

describe('helpers', () => {
  const product = (price: number) => ({ id: 1, price, stock: 10 }) as Product;

  it('cartSubtotal suma precio por cantidad', () => {
    expect(cartSubtotal([{ product: product(1000), quantity: 2 }, { product: product(500), quantity: 3 }])).toBe(3500);
    expect(cartSubtotal([])).toBe(0);
  });

  it('toCsv genera encabezados y escapa comillas', () => {
    const csv = toCsv([{ name: 'Mouse "pro"', units: 3 }]);
    expect(csv).toBe('name,units\n"Mouse ""pro""","3"');
    expect(toCsv([])).toBe('');
  });

  it('toInputDateTime recorta a minutos para inputs datetime-local', () => {
    expect(toInputDateTime('2025-05-01T08:30:00')).toBe('2025-05-01T08:30');
  });
});
