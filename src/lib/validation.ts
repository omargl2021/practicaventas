import {
  PRODUCT_CATEGORIES,
  type PaymentMethod,
  type ProductCategory,
  type ProductIconKey,
  type ShiftType,
  type UserRole,
} from '../types/pos';

export const CONSTRAINTS = {
  USERNAME_PATTERN: /^[a-z0-9._-]+$/,
  SKU_PATTERN: /^[A-Za-z0-9\-_]+$/,
  USERNAME_MIN: 3,
  USERNAME_MAX: 32,
  PASSWORD_MIN: 5,
  PASSWORD_MAX: 64,
  SKU_MIN: 2,
  SKU_MAX: 40,
  PRODUCT_NAME_MIN: 2,
  PRODUCT_NAME_MAX: 120,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 80,
  CUSTOMER_NAME_MIN: 1,
  CUSTOMER_NAME_MAX: 100,
  ADDRESS_MAX: 160,
  RFC_MAX: 24,
  FOOTER_MAX: 160,
  NOTES_MAX: 300,
  PERIOD_LABEL_MAX: 80,
  PRICE_MAX: 10000000,
  STOCK_MAX: 100000,
  MIN_STOCK_MAX: 1000,
  TAX_RATE_MAX: 50,
} as const;

export function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().slice(0, CONSTRAINTS.USERNAME_MAX);
}

export function generateStrongPassword(length = 10): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*';
  const all = upper + lower + digits + symbols;

  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);

  const chars: string[] = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    symbols[bytes[3] % symbols.length],
  ];

  for (let i = 4; i < length; i++) {
    chars.push(all[bytes[i] % all.length]);
  }

  const shuffleBytes = new Uint32Array(length);
  crypto.getRandomValues(shuffleBytes);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = shuffleBytes[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export function generateSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function validateCredentials(input: {
  username: string;
  password: string;
  displayName?: string;
}): { valid: boolean; error?: string; username?: string; displayName?: string } {
  const username = normalizeUsername(input.username);
  if (
    username.length < CONSTRAINTS.USERNAME_MIN ||
    username.length > CONSTRAINTS.USERNAME_MAX ||
    !CONSTRAINTS.USERNAME_PATTERN.test(username)
  ) {
    return {
      valid: false,
      error:
        'El usuario debe tener entre 3 y 32 caracteres (solo letras minúsculas, números, punto, guion o guion bajo).',
    };
  }
  if (
    input.password.length < CONSTRAINTS.PASSWORD_MIN ||
    input.password.length > CONSTRAINTS.PASSWORD_MAX
  ) {
    return {
      valid: false,
      error: `La contraseña debe tener entre ${CONSTRAINTS.PASSWORD_MIN} y ${CONSTRAINTS.PASSWORD_MAX} caracteres.`,
    };
  }
  if (input.displayName !== undefined) {
    const displayName = sanitizeString(input.displayName, CONSTRAINTS.DISPLAY_NAME_MAX);
    if (displayName.length < CONSTRAINTS.DISPLAY_NAME_MIN) {
      return { valid: false, error: 'Ingresa el nombre completo del usuario.' };
    }
    return { valid: true, username, displayName };
  }
  return { valid: true, username };
}

export interface ProductInput {
  sku: string;
  name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  minStock: number;
  iconKey: ProductIconKey;
}

export function validateProductInput(
  input: ProductInput
): { valid: boolean; error?: string; sanitized?: ProductInput } {
  const sku = sanitizeString(input.sku, CONSTRAINTS.SKU_MAX).toUpperCase();
  const name = sanitizeString(input.name, CONSTRAINTS.PRODUCT_NAME_MAX);

  if (sku.length < CONSTRAINTS.SKU_MIN || !CONSTRAINTS.SKU_PATTERN.test(sku)) {
    return {
      valid: false,
      error: 'El SKU debe tener entre 2 y 40 caracteres (solo letras, números, guiones y guion bajo).',
    };
  }
  if (name.length < CONSTRAINTS.PRODUCT_NAME_MIN) {
    return {
      valid: false,
      error: 'El nombre del producto debe tener al menos 2 caracteres.',
    };
  }
  if (!PRODUCT_CATEGORIES.includes(input.category)) {
    return { valid: false, error: 'Selecciona una categoría válida.' };
  }
  if (!Number.isFinite(input.price) || input.price < 0 || input.price > CONSTRAINTS.PRICE_MAX) {
    return { valid: false, error: 'El precio debe ser un monto válido mayor o igual a 0.' };
  }
  const stock = Math.trunc(input.stock);
  if (!Number.isFinite(stock) || stock < 0 || stock > CONSTRAINTS.STOCK_MAX) {
    return { valid: false, error: 'El stock debe ser un número entero entre 0 y 100,000.' };
  }
  const minStock = Math.trunc(input.minStock);
  if (!Number.isFinite(minStock) || minStock < 0 || minStock > CONSTRAINTS.MIN_STOCK_MAX) {
    return { valid: false, error: 'El stock mínimo debe ser un entero entre 0 y 1,000.' };
  }

  return {
    valid: true,
    sanitized: {
      sku,
      name,
      category: input.category,
      price: Math.round(input.price * 100) / 100,
      stock,
      minStock,
      iconKey: input.iconKey,
    },
  };
}

export function inferIconForCategory(category: ProductCategory): ProductIconKey {
  switch (category) {
    case 'Procesadores':
      return 'cpu';
    case 'Tarjetas Gráficas':
      return 'gpu';
    case 'Memoria & Almacenamiento':
      return 'ram';
    case 'Periféricos':
      return 'keyboard';
    case 'Tarjetas Madre':
      return 'motherboard';
    case 'Fuentes & Gabinetes':
      return 'psu';
    default:
      return 'hardware';
  }
}

export function validateStaffCreationInput(input: {
  username: string;
  password: string;
  displayName: string;
  role: UserRole;
  shift: ShiftType;
}): { valid: boolean; error?: string; username?: string; displayName?: string } {
  return validateCredentials({
    username: input.username,
    password: input.password,
    displayName: input.displayName,
  });
}

export function validatePaymentMethod(method: string): method is PaymentMethod {
  return method === 'Efectivo' || method === 'Tarjeta' || method === 'Transferencia';
}
