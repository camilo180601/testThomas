import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { OrderService, ProductService } from './api.services';

describe('API services', () => {
    let ctrl: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(withXhr()), provideHttpClientTesting()] });
        ctrl = TestBed.inject(HttpTestingController);
    });

    afterEach(() => ctrl.verify());

    it('ProductService.search envía solo los criterios con valor', () => {
        TestBed.inject(ProductService)
            .search({ q: 'mouse', category: '', minPrice: 1000, maxPrice: null, active: true }, { page: 1, size: 5 })
            .subscribe();
        const req = ctrl.expectOne((r) => r.url === '/api/products');
        expect(req.request.params.get('q')).toBe('mouse');
        expect(req.request.params.get('minPrice')).toBe('1000');
        expect(req.request.params.get('active')).toBe('true');
        expect(req.request.params.get('page')).toBe('1');
        expect(req.request.params.has('category')).toBe(false);
        expect(req.request.params.has('maxPrice')).toBe(false);
    });

    it('OrderService.createRandom llama al endpoint de pedido aleatorio', () => {
        TestBed.inject(OrderService).createRandom(7).subscribe();
        const req = ctrl.expectOne((r) => r.url === '/api/orders/random');
        expect(req.request.method).toBe('POST');
        expect(req.request.params.get('customerId')).toBe('7');
    });

    it('OrderService.create envía los ítems de la orden', () => {
        TestBed.inject(OrderService).create({ items: [{ productId: 1, quantity: 2 }] }).subscribe();
        const req = ctrl.expectOne('/api/orders');
        expect(req.request.body.items).toEqual([{ productId: 1, quantity: 2 }]);
    });
});
