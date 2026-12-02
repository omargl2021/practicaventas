import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { INITIAL_HARDWARE_CATALOG } from '../lib/seedData';
import { DEFAULT_STORE_SETTINGS } from '../types/pos';

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), 'data');
const dbFilePath = process.env.SQLITE_DB_PATH
  ? path.resolve(process.env.SQLITE_DB_PATH)
  : path.join(DEFAULT_DATA_DIR, 'techglass.sqlite');

fs.mkdirSync(path.dirname(dbFilePath), { recursive: true });

export const db = new Database(dbFilePath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ---------------------------------------------------------------------------
// Password hashing (scrypt + random salt + timing-safe comparison)
// ---------------------------------------------------------------------------
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

// ---------------------------------------------------------------------------
// Schema initialization & first-run seed
// ---------------------------------------------------------------------------
export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'vendedor')),
      shift TEXT NOT NULL DEFAULT 'Completo',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      sku TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      stock INTEGER NOT NULL,
      min_stock INTEGER NOT NULL DEFAULT 3,
      icon_key TEXT NOT NULL DEFAULT 'hardware',
      created_by_uid TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sales (
      id TEXT PRIMARY KEY,
      folio TEXT UNIQUE NOT NULL,
      seller_uid TEXT NOT NULL,
      seller_name TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('Efectivo', 'Tarjeta', 'Transferencia')),
      subtotal REAL NOT NULL,
      tax_rate REAL NOT NULL,
      tax_amount REAL NOT NULL,
      total REAL NOT NULL,
      amount_received REAL NOT NULL,
      change_given REAL NOT NULL,
      item_count INTEGER NOT NULL,
      primary_category TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sale_items (
      id TEXT PRIMARY KEY,
      sale_id TEXT NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL,
      sku TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      unit_price REAL NOT NULL,
      qty INTEGER NOT NULL,
      line_total REAL NOT NULL,
      seller_uid TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cash_cuts (
      id TEXT PRIMARY KEY,
      closed_by_uid TEXT NOT NULL,
      closed_by_name TEXT NOT NULL,
      period_label TEXT NOT NULL,
      sales_count INTEGER NOT NULL,
      total_efectivo REAL NOT NULL,
      total_tarjeta REAL NOT NULL,
      total_transferencia REAL NOT NULL,
      gross_total REAL NOT NULL,
      expected_cash REAL NOT NULL,
      counted_cash REAL NOT NULL,
      difference REAL NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      id TEXT PRIMARY KEY,
      store_name TEXT NOT NULL,
      address TEXT NOT NULL,
      rfc TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'MXN',
      tax_rate REAL NOT NULL DEFAULT 16,
      low_stock_threshold INTEGER NOT NULL DEFAULT 3,
      ticket_footer TEXT NOT NULL,
      updated_by_uid TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sales_seller ON sales(seller_uid);
    CREATE INDEX IF NOT EXISTS idx_sales_created ON sales(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON sale_items(sale_id);
  `);

  const now = new Date().toISOString();

  // Seed default users only if table is empty
  const userCountRow = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCountRow.count === 0) {
    const adminPassword = '12345';
    const sellerPassword = '12345';

    const insertUser = db.prepare(`
      INSERT INTO users (id, username, display_name, password_hash, role, shift, active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertUser.run(
      'usr_admin_01',
      'admin',
      'Admin Principal',
      hashPassword(adminPassword),
      'admin',
      'Completo',
      1,
      now,
      now
    );
    insertUser.run(
      'usr_vendedor_01',
      'vendedor',
      'Laura Gómez',
      hashPassword(sellerPassword),
      'vendedor',
      'Matutino',
      1,
      now,
      now
    );
  }

  // Seed store settings if absent
  const settingsRow = db.prepare("SELECT id FROM settings WHERE id = 'store'").get();
  if (!settingsRow) {
    db.prepare(`
      INSERT INTO settings (id, store_name, address, rfc, currency, tax_rate, low_stock_threshold, ticket_footer, updated_by_uid, updated_at)
      VALUES ('store', ?, ?, ?, ?, ?, ?, ?, 'usr_admin_01', ?)
    `).run(
      DEFAULT_STORE_SETTINGS.storeName,
      DEFAULT_STORE_SETTINGS.address,
      DEFAULT_STORE_SETTINGS.rfc,
      DEFAULT_STORE_SETTINGS.currency,
      DEFAULT_STORE_SETTINGS.taxRate,
      DEFAULT_STORE_SETTINGS.lowStockThreshold,
      DEFAULT_STORE_SETTINGS.ticketFooter,
      now
    );
  }

  // Seed initial PC hardware catalog only if products table is empty
  const prodCountRow = db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number };
  if (prodCountRow.count === 0) {
    seedCatalogRows('usr_admin_01');
  }
}

export function seedCatalogRows(adminUid: string): number {
  const now = new Date().toISOString();
  const insertProd = db.prepare(`
    INSERT OR IGNORE INTO products (id, sku, name, category, price, stock, min_stock, icon_key, created_by_uid, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertMany = db.transaction(() => {
    let inserted = 0;
    for (const item of INITIAL_HARDWARE_CATALOG) {
      const info = insertProd.run(
        item.id,
        item.sku,
        item.name,
        item.category,
        item.price,
        item.stock,
        item.minStock,
        item.iconKey,
        adminUid,
        now,
        now
      );
      inserted += info.changes;
    }
    return inserted;
  });
  return insertMany();
}
