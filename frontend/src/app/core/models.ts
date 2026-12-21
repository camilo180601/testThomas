export type Role = 'ADMIN' | 'CUSTOMER';
export type OrderStatus = 'PENDING' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
export type AdjustmentType = 'IN' | 'OUT' | 'SET';

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface User {
  id: number;
  username: string;
  email: string;
  fullName: string;
  role: Role;
  active: boolean;
  createdAt?: string;
}

export interface AuthResponse {
  expiresAt: string;
  user: User;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  fullName: string;
}

export interface UserRequest {
  username?: string;
  email: string;
  password?: string | null;
  fullName: string;
  role: Role;
  active: boolean;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  description?: string;
  category: string;
  price: number;
  active: boolean;
  stock: number;
  minStock: number;
  lowStock: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductRequest {
  sku: string;
  name: string;
  description?: string | null;
  category: string;
  price: number;
  active: boolean;
  initialStock?: number | null;
  minStock?: number | null;
}

export interface ProductFilter {
  q?: string | null;
  name?: string | null;
  sku?: string | null;
  category?: string | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  active?: boolean | null;
  inStock?: boolean | null;
}

export interface Inventory {
  id: number;
  productId: number;
  sku: string;
  productName: string;
  productActive: boolean;
  quantity: number;
  minStock: number;
  lowStock: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface StockAdjustment {
  type: AdjustmentType;
  quantity: number;
  minStock?: number | null;
  reason: string;
}

export interface OrderItem {
  id: number;
  productId: number;
  sku: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  customerId: number;
  customerUsername: string;
  customerName: string;
  status: OrderStatus;
  /** Transiciones que permite el backend desde el estado actual. */
  nextStatuses: OrderStatus[];
  randomOrder: boolean;
  subtotal: number;
  discountPercentage: number;
  discountAmount: number;
  total: number;
  appliedDiscounts: string[];
  createdAt: string;
  createdBy?: string;
  items: OrderItem[];
}

export interface OrderRequest {
  customerId?: number | null;
  items: { productId: number; quantity: number }[];
}

export interface DiscountSettings {
  id?: number;
  rangeStart: string;
  rangeEnd: string;
  rangeDiscountPct: number;
  randomOrderDiscountPct: number;
  frequentCustomerDiscountPct: number;
  frequentCustomerMinOrders: number;
  enabled: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface DiscountStatus {
  promotionActive: boolean;
  rangeStart: string;
  rangeEnd: string;
  frequentCustomer: boolean;
  customerOrders: number;
  frequentCustomerMinOrders: number;
  normalOrderPct: number;
  randomOrderPct: number;
}

export interface TopProduct {
  productId: number;
  sku: string;
  name: string;
  category: string;
  unitsSold: number;
  revenue: number;
}

export interface TopCustomer {
  customerId: number;
  username: string;
  fullName: string;
  email: string;
  orderCount: number;
  totalSpent: number;
  frequent: boolean;
}

export interface DashboardSummary {
  totalProducts: number;
  activeProducts: number;
  lowStockProducts: number;
  totalOrders: number;
  totalRevenue: number;
  totalUsers: number;
}

export interface AuditLog {
  id: number;
  eventTime: string;
  username: string;
  action: string;
  entityName: string;
  entityId?: string;
  details?: string;
  success: boolean;
  ipAddress?: string;
}

export interface ApiError {
  status: number;
  message: string;
  fieldErrors?: Record<string, string>;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Pendiente',
  PAID: 'Pagada',
  SHIPPED: 'Enviada',
  DELIVERED: 'Entregada',
  CANCELLED: 'Cancelada',
};
