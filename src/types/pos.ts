export type UserRole = 'admin' | 'vendedor';
export type ShiftType = 'Completo' | 'Matutino' | 'Vespertino' | 'Nocturno';
export type PaymentMethod = 'Efectivo' | 'Tarjeta' | 'Transferencia';
export type ProductCategory =
  | 'Procesadores'
  | 'Tarjetas Gráficas'
  | 'Memoria & Almacenamiento'
  | 'Periféricos'
  | 'Tarjetas Madre'
  | 'Fuentes & Gabinetes';

export type ProductIconKey =
  | 'cpu'
  | 'gpu'
  | 'ram'
  | 'ssd'
  | 'keyboard'
  | 'mouse'
  | 'motherboard'
  | 'psu'
  | 'monitor'
  | 'hardware';

export type NavTab = 'pos' | 'inventory' | 'sales' | 'staff' | 'reports' | 'settings';

export type DateValue = string | Date | null | undefined;

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  role: UserRole;
  shift: ShiftType;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  minStock: number;
  iconKey: ProductIconKey;
  storeId: 'default';
  createdByUid: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  category: ProductCategory;
  unitPrice: number;
  qty: number;
  maxStock: number;
}

export interface SaleItem {
  id?: string;
  saleId: string;
  productId: string;
  sku: string;
  name: string;
  category: string;
  unitPrice: number;
  qty: number;
  lineTotal: number;
  sellerUid: string;
}

export interface SaleRecord {
  id: string;
  folio: string;
  storeId: 'default';
  sellerUid: string;
  sellerName: string;
  customerName: string;
  paymentMethod: PaymentMethod;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  amountReceived: number;
  changeGiven: number;
  itemCount: number;
  primaryCategory: string;
  status: 'completed';
  createdAt?: string;
  items?: SaleItem[];
}

export interface CashCutRecord {
  id: string;
  storeId: 'default';
  closedByUid: string;
  closedByName: string;
  periodLabel: string;
  salesCount: number;
  totalEfectivo: number;
  totalTarjeta: number;
  totalTransferencia: number;
  grossTotal: number;
  expectedCash: number;
  countedCash: number;
  difference: number;
  notes: string;
  createdAt?: string;
}

export interface StoreSettings {
  storeName: string;
  address: string;
  rfc: string;
  currency: 'MXN';
  taxRate: number;
  lowStockThreshold: number;
  ticketFooter: string;
  updatedByUid?: string;
  updatedAt?: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Procesadores',
  'Tarjetas Gráficas',
  'Memoria & Almacenamiento',
  'Periféricos',
  'Tarjetas Madre',
  'Fuentes & Gabinetes',
];

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'TechGlass Hardware',
  address: 'Av. Tecnológico #404, Local 12',
  rfc: 'TGH260101XYZ',
  currency: 'MXN',
  taxRate: 16,
  lowStockThreshold: 3,
  ticketFooter: '¡Gracias por potenciar tu setup con nosotros!',
};
