import type { CashCutRecord, DateValue, Product, SaleRecord } from '../types/pos';

export function formatMXN(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

function parseDate(value: DateValue): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDateTime(value?: DateValue): string {
  const date = parseDate(value);
  if (!date) return 'Recién registrada';
  return new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

export function formatShortDate(value?: DateValue): string {
  const date = parseDate(value);
  if (!date) return '';
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function toMillis(value?: DateValue): number {
  const date = parseDate(value);
  return date ? date.getTime() : Date.now();
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportSalesToCsv(sales: SaleRecord[]): void {
  const today = new Date().toISOString().slice(0, 10);
  const headers = [
    'Folio',
    'Fecha y Hora',
    'Vendedor',
    'Cliente',
    'Metodo de Pago',
    'Articulos',
    'Categoria Principal',
    'Subtotal (MXN)',
    'IVA (%)',
    'IVA (MXN)',
    'Total (MXN)',
    'Recibido (MXN)',
    'Cambio (MXN)',
  ];
  const rows = sales.map((s) => [
    s.folio,
    formatDateTime(s.createdAt),
    s.sellerName,
    s.customerName,
    s.paymentMethod,
    s.itemCount,
    s.primaryCategory,
    s.subtotal.toFixed(2),
    s.taxRate.toFixed(2),
    s.taxAmount.toFixed(2),
    s.total.toFixed(2),
    s.amountReceived.toFixed(2),
    s.changeGiven.toFixed(2),
  ]);
  downloadCsv(`ventas-techglass-${today}.csv`, headers, rows);
}

export function exportInventoryToCsv(products: Product[]): void {
  const today = new Date().toISOString().slice(0, 10);
  const headers = [
    'SKU',
    'Producto',
    'Categoria',
    'Precio Unitario (MXN)',
    'Stock Actual',
    'Stock Minimo',
    'Valor en Almacen (MXN)',
  ];
  const rows = products.map((p) => [
    p.sku,
    p.name,
    p.category,
    p.price.toFixed(2),
    p.stock,
    p.minStock,
    (p.price * p.stock).toFixed(2),
  ]);
  downloadCsv(`inventario-techglass-${today}.csv`, headers, rows);
}

export function exportCashCutsToCsv(cuts: CashCutRecord[]): void {
  const today = new Date().toISOString().slice(0, 10);
  const headers = [
    'Fecha de Corte',
    'Periodo',
    'Responsable',
    'Tickets',
    'Efectivo (MXN)',
    'Tarjeta (MXN)',
    'Transferencia (MXN)',
    'Total Bruto (MXN)',
    'Efectivo Esperado (MXN)',
    'Efectivo Contado (MXN)',
    'Diferencia (MXN)',
    'Notas',
  ];
  const rows = cuts.map((c) => [
    formatDateTime(c.createdAt),
    c.periodLabel,
    c.closedByName,
    c.salesCount,
    c.totalEfectivo.toFixed(2),
    c.totalTarjeta.toFixed(2),
    c.totalTransferencia.toFixed(2),
    c.grossTotal.toFixed(2),
    c.expectedCash.toFixed(2),
    c.countedCash.toFixed(2),
    c.difference.toFixed(2),
    c.notes,
  ]);
  downloadCsv(`cortes-caja-techglass-${today}.csv`, headers, rows);
}
