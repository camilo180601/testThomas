import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { toParams } from '../http-params';
import {
  AuditLog,
  DashboardSummary,
  DiscountSettings,
  DiscountStatus,
  Inventory,
  Order,
  OrderRequest,
  OrderStatus,
  Page,
  Product,
  ProductFilter,
  ProductRequest,
  Role,
  StockAdjustment,
  TopCustomer,
  TopProduct,
  User,
  UserRequest,
} from '../models';

const API = environment.apiUrl;

export interface PageQuery {
  page?: number;
  size?: number;
  sort?: string;
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);

  search(filter: ProductFilter, page: PageQuery = {}): Observable<Page<Product>> {
    return this.http.get<Page<Product>>(`${API}/products`, { params: toParams({ ...filter, ...page }) });
  }

  categories(): Observable<string[]> {
    return this.http.get<string[]>(`${API}/products/categories`);
  }

  create(body: ProductRequest): Observable<Product> {
    return this.http.post<Product>(`${API}/products`, body);
  }

  update(id: number, body: ProductRequest): Observable<Product> {
    return this.http.put<Product>(`${API}/products/${id}`, body);
  }

  setActive(id: number, active: boolean): Observable<Product> {
    return this.http.patch<Product>(`${API}/products/${id}/status`, null, { params: { active } });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${API}/products/${id}`);
  }
}

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly http = inject(HttpClient);

  search(search: string, lowStock: boolean, page: PageQuery = {}): Observable<Page<Inventory>> {
    return this.http.get<Page<Inventory>>(`${API}/inventory`, { params: toParams({ search, lowStock, ...page }) });
  }

  adjust(productId: number, body: StockAdjustment): Observable<Inventory> {
    return this.http.post<Inventory>(`${API}/inventory/product/${productId}/adjust`, body);
  }
}

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);

  search(filter: { customerId?: number | null; status?: OrderStatus | null }, page: PageQuery = {}): Observable<Page<Order>> {
    return this.http.get<Page<Order>>(`${API}/orders`, { params: toParams({ ...filter, ...page }) });
  }

  get(id: number): Observable<Order> {
    return this.http.get<Order>(`${API}/orders/${id}`);
  }

  create(body: OrderRequest): Observable<Order> {
    return this.http.post<Order>(`${API}/orders`, body);
  }

  createRandom(customerId?: number | null): Observable<Order> {
    return this.http.post<Order>(`${API}/orders/random`, null, { params: toParams({ customerId }) });
  }

  updateStatus(id: number, status: OrderStatus): Observable<Order> {
    return this.http.patch<Order>(`${API}/orders/${id}/status`, { status });
  }

  cancel(id: number): Observable<Order> {
    return this.http.patch<Order>(`${API}/orders/${id}/cancel`, null);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${API}/orders/${id}`);
  }
}

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);

  search(search: string, role: Role | null, page: PageQuery = {}): Observable<Page<User>> {
    return this.http.get<Page<User>>(`${API}/users`, { params: toParams({ search, role, ...page }) });
  }

  create(body: UserRequest): Observable<User> {
    return this.http.post<User>(`${API}/users`, body);
  }

  update(id: number, body: UserRequest): Observable<User> {
    return this.http.put<User>(`${API}/users/${id}`, body);
  }

  setActive(id: number, active: boolean): Observable<User> {
    return this.http.patch<User>(`${API}/users/${id}/status`, null, { params: { active } });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${API}/users/${id}`);
  }
}

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly http = inject(HttpClient);

  summary(): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(`${API}/reports/summary`);
  }

  activeProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(`${API}/reports/active-products`);
  }

  topProducts(): Observable<TopProduct[]> {
    return this.http.get<TopProduct[]>(`${API}/reports/top-products`);
  }

  topCustomers(): Observable<TopCustomer[]> {
    return this.http.get<TopCustomer[]>(`${API}/reports/top-customers`);
  }
}

@Injectable({ providedIn: 'root' })
export class DiscountService {
  private readonly http = inject(HttpClient);

  status(): Observable<DiscountStatus> {
    return this.http.get<DiscountStatus>(`${API}/discounts/status`);
  }

  settings(): Observable<DiscountSettings> {
    return this.http.get<DiscountSettings>(`${API}/discounts/settings`);
  }

  update(body: DiscountSettings): Observable<DiscountSettings> {
    return this.http.put<DiscountSettings>(`${API}/discounts/settings`, body);
  }
}

@Injectable({ providedIn: 'root' })
export class AuditService {
  private readonly http = inject(HttpClient);

  search(filter: { username?: string; action?: string; entity?: string }, page: PageQuery = {}): Observable<Page<AuditLog>> {
    return this.http.get<Page<AuditLog>>(`${API}/audit`, { params: toParams({ ...filter, ...page }) });
  }
}
