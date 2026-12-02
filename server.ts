import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  db,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  initializeDatabase,
  seedCatalogRows,
  verifyPassword,
} from './src/server/db';
import {
  CONSTRAINTS,
  normalizeUsername,
  sanitizeString,
  validateCredentials,
  validatePaymentMethod,
  validateProductInput,
} from './src/lib/validation';
import {
  DEFAULT_STORE_SETTINGS,
  type ProductCategory,
  type ProductIconKey,
  type ShiftType,
  type UserRole,
} from './src/types/pos';

initializeDatabase();

const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

interface DbUserRow {
  id: string;
  username: string;
  display_name: string;
  password_hash: string;
  role: UserRole;
  shift: ShiftType;
  active: number;
  created_at: string;
  updated_at: string;
}

interface AuthenticatedUser {
  uid: string;
  username: string;
  displayName: string;
  role: UserRole;
  shift: ShiftType;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

interface AuthedRequest extends Request {
  user?: AuthenticatedUser;
  tokenHash?: string;
}

function mapUserRow(row: DbUserRow): AuthenticatedUser {
  return {
    uid: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    shift: row.shift,
    active: row.active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapProductRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    sku: String(row.sku),
    name: String(row.name),
    category: row.category as ProductCategory,
    price: Number(row.price),
    stock: Number(row.stock),
    minStock: Number(row.min_stock),
    iconKey: row.icon_key as ProductIconKey,
    storeId: 'default' as const,
    createdByUid: String(row.created_by_uid),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapSaleRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    folio: String(row.folio),
    storeId: 'default' as const,
    sellerUid: String(row.seller_uid),
    sellerName: String(row.seller_name),
    customerName: String(row.customer_name),
    paymentMethod: String(row.payment_method),
    subtotal: Number(row.subtotal),
    taxRate: Number(row.tax_rate),
    taxAmount: Number(row.tax_amount),
    total: Number(row.total),
    amountReceived: Number(row.amount_received),
    changeGiven: Number(row.change_given),
    itemCount: Number(row.item_count),
    primaryCategory: String(row.primary_category),
    status: 'completed' as const,
    createdAt: String(row.created_at),
  };
}

function mapSaleItemRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    saleId: String(row.sale_id),
    productId: String(row.product_id),
    sku: String(row.sku),
    name: String(row.name),
    category: String(row.category),
    unitPrice: Number(row.unit_price),
    qty: Number(row.qty),
    lineTotal: Number(row.line_total),
    sellerUid: String(row.seller_uid),
  };
}

function mapCashCutRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    storeId: 'default' as const,
    closedByUid: String(row.closed_by_uid),
    closedByName: String(row.closed_by_name),
    periodLabel: String(row.period_label),
    salesCount: Number(row.sales_count),
    totalEfectivo: Number(row.total_efectivo),
    totalTarjeta: Number(row.total_tarjeta),
    totalTransferencia: Number(row.total_transferencia),
    grossTotal: Number(row.gross_total),
    expectedCash: Number(row.expected_cash),
    countedCash: Number(row.counted_cash),
    difference: Number(row.difference),
    notes: String(row.notes),
    createdAt: String(row.created_at),
  };
}

function mapSettingsRow(row: Record<string, unknown> | undefined) {
  if (!row) return DEFAULT_STORE_SETTINGS;
  return {
    storeName: String(row.store_name),
    address: String(row.address),
    rfc: String(row.rfc),
    currency: 'MXN' as const,
    taxRate: Number(row.tax_rate),
    lowStockThreshold: Number(row.low_stock_threshold),
    ticketFooter: String(row.ticket_footer),
    updatedByUid: String(row.updated_by_uid),
    updatedAt: String(row.updated_at),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}`;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesión no autorizada.' });
    return;
  }
  const rawToken = header.slice('Bearer '.length).trim();
  if (!rawToken || rawToken.length < 16) {
    res.status(401).json({ error: 'Token de sesión inválido.' });
    return;
  }

  const tokenHash = hashSessionToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.*, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as (DbUserRow & { expires_at: number }) | undefined;

  if (!row || row.expires_at < Date.now()) {
    if (row) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    }
    res.status(401).json({ error: 'Tu sesión expiró. Inicia sesión nuevamente.' });
    return;
  }

  if (row.active !== 1) {
    res.status(403).json({ error: 'Tu cuenta está suspendida. Contacta al Administrador.' });
    return;
  }

  req.user = mapUserRow(row);
  req.tokenHash = tokenHash;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Permisos de Administrador requeridos.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // -------------------------------------------------------------------------
  // Auth Endpoints
  // -------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, database: 'sqlite' });
  });

  app.post('/api/auth/login', (req, res) => {
    const rawUser = typeof req.body?.username === 'string' ? req.body.username : '';
    const rawPass = typeof req.body?.password === 'string' ? req.body.password : '';

    const username = normalizeUsername(rawUser);
    if (!username || !rawPass) {
      res.status(400).json({ error: 'Ingresa tu usuario y contraseña.' });
      return;
    }

    const userRow = db
      .prepare('SELECT * FROM users WHERE username = ?')
      .get(username) as DbUserRow | undefined;

    if (!userRow || !verifyPassword(rawPass, userRow.password_hash)) {
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }

    if (userRow.active !== 1) {
      res.status(403).json({ error: 'Tu cuenta está suspendida. Contacta al Administrador.' });
      return;
    }

    // Purge expired sessions opportunistically
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());

    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const now = new Date().toISOString();
    const expiresAt = Date.now() + SESSION_TTL_MS;

    db.prepare(
      'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
    ).run(tokenHash, userRow.id, expiresAt, now);

    res.json({
      token,
      user: mapUserRow(userRow),
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.tokenHash) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.tokenHash);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  // -------------------------------------------------------------------------
  // Bootstrap State (Products, Sales, Settings, and Admin datasets)
  // -------------------------------------------------------------------------
  app.get('/api/pos/state', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const settingsRow = db
      .prepare("SELECT * FROM settings WHERE id = 'store'")
      .get() as Record<string, unknown> | undefined;

    const productRows = db
      .prepare('SELECT * FROM products ORDER BY category ASC, name ASC')
      .all() as Record<string, unknown>[];

    const saleRows =
      user.role === 'admin'
        ? (db.prepare('SELECT * FROM sales ORDER BY created_at DESC').all() as Record<string, unknown>[])
        : (db
            .prepare('SELECT * FROM sales WHERE seller_uid = ? ORDER BY created_at DESC')
            .all(user.uid) as Record<string, unknown>[]);

    const staffRows =
      user.role === 'admin'
        ? (db
            .prepare(
              "SELECT * FROM users ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, display_name ASC"
            )
            .all() as DbUserRow[])
        : [];

    const cashCutRows =
      user.role === 'admin'
        ? (db.prepare('SELECT * FROM cash_cuts ORDER BY created_at DESC').all() as Record<string, unknown>[])
        : [];

    res.json({
      settings: mapSettingsRow(settingsRow),
      products: productRows.map(mapProductRow),
      sales: saleRows.map(mapSaleRow),
      staff: staffRows.map(mapUserRow),
      cashCuts: cashCutRows.map(mapCashCutRow),
    });
  });

  // -------------------------------------------------------------------------
  // Products CRUD (Admin) & Initial Catalog Seed
  // -------------------------------------------------------------------------
  app.post('/api/products/seed', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const inserted = seedCatalogRows(req.user!.uid);
    const productRows = db
      .prepare('SELECT * FROM products ORDER BY category ASC, name ASC')
      .all() as Record<string, unknown>[];
    res.json({ inserted, products: productRows.map(mapProductRow) });
  });

  app.post('/api/products', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const check = validateProductInput({
      sku: String(req.body?.sku ?? ''),
      name: String(req.body?.name ?? ''),
      category: req.body?.category as ProductCategory,
      price: Number(req.body?.price),
      stock: Number(req.body?.stock),
      minStock: Number(req.body?.minStock ?? 3),
      iconKey: (req.body?.iconKey ?? 'hardware') as ProductIconKey,
    });

    if (!check.valid || !check.sanitized) {
      res.status(400).json({ error: check.error || 'Datos de producto inválidos.' });
      return;
    }

    const d = check.sanitized;
    const now = new Date().toISOString();
    const id = makeId('prod');

    try {
      db.prepare(`
        INSERT INTO products (id, sku, name, category, price, stock, min_stock, icon_key, created_by_uid, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, d.sku, d.name, d.category, d.price, d.stock, d.minStock, d.iconKey, req.user!.uid, now, now);

      const created = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>;
      res.status(201).json({ product: mapProductRow(created) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('UNIQUE')) {
        res.status(409).json({ error: `Ya existe un producto con el SKU ${d.sku}.` });
        return;
      }
      res.status(500).json({ error: 'Error al crear el producto.' });
    }
  });

  app.put('/api/products/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const id = String(req.params.id || '');
    const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }

    const check = validateProductInput({
      sku: String(req.body?.sku ?? ''),
      name: String(req.body?.name ?? ''),
      category: req.body?.category as ProductCategory,
      price: Number(req.body?.price),
      stock: Number(req.body?.stock),
      minStock: Number(req.body?.minStock ?? 3),
      iconKey: (req.body?.iconKey ?? 'hardware') as ProductIconKey,
    });

    if (!check.valid || !check.sanitized) {
      res.status(400).json({ error: check.error || 'Datos de producto inválidos.' });
      return;
    }

    const d = check.sanitized;
    const now = new Date().toISOString();

    try {
      db.prepare(`
        UPDATE products
        SET sku = ?, name = ?, category = ?, price = ?, stock = ?, min_stock = ?, icon_key = ?, updated_at = ?
        WHERE id = ?
      `).run(d.sku, d.name, d.category, d.price, d.stock, d.minStock, d.iconKey, now, id);

      const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>;
      res.json({ product: mapProductRow(updated) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('UNIQUE')) {
        res.status(409).json({ error: `Ya existe otro producto con el SKU ${d.sku}.` });
        return;
      }
      res.status(500).json({ error: 'Error al actualizar el producto.' });
    }
  });

  app.delete('/api/products/:id', requireAuth, requireAdmin, (req, res) => {
    const id = String(req.params.id || '');
    const info = db.prepare('DELETE FROM products WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // Sales & Atomic Checkout Transaction
  // -------------------------------------------------------------------------
  app.post('/api/sales', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const paymentMethod = String(req.body?.paymentMethod ?? '');
    const amountReceivedRaw = Number(req.body?.amountReceived ?? 0);
    const customerName = sanitizeString(
      String(req.body?.customerName || 'Público General'),
      CONSTRAINTS.CUSTOMER_NAME_MAX
    );

    if (rawItems.length === 0 || rawItems.length > 200) {
      res.status(400).json({ error: 'Agrega al menos un componente al carrito.' });
      return;
    }
    if (!validatePaymentMethod(paymentMethod)) {
      res.status(400).json({ error: 'Método de pago inválido.' });
      return;
    }

    const settingsRow = db
      .prepare("SELECT * FROM settings WHERE id = 'store'")
      .get() as Record<string, unknown> | undefined;
    const settings = mapSettingsRow(settingsRow);

    const runCheckout = db.transaction(() => {
      const resolvedItems: {
        productId: string;
        sku: string;
        name: string;
        category: string;
        unitPrice: number;
        qty: number;
        lineTotal: number;
        newStock: number;
      }[] = [];

      const getProd = db.prepare('SELECT * FROM products WHERE id = ?');

      for (const entry of rawItems) {
        const productId = String(entry?.productId ?? '');
        const qty = Math.trunc(Number(entry?.qty ?? 0));
        if (!productId || !Number.isFinite(qty) || qty < 1 || qty > 500) {
          throw Object.assign(new Error('Cantidad inválida en el carrito.'), { status: 400 });
        }

        const prod = getProd.get(productId) as Record<string, unknown> | undefined;
        if (!prod) {
          throw Object.assign(new Error('Uno de los productos ya no existe en inventario.'), { status: 404 });
        }

        const currentStock = Number(prod.stock);
        if (currentStock < qty) {
          throw Object.assign(
            new Error(`Stock insuficiente para "${String(prod.name)}" (disponibles: ${currentStock}).`),
            { status: 409 }
          );
        }

        const unitPrice = Number(prod.price);
        resolvedItems.push({
          productId,
          sku: String(prod.sku),
          name: String(prod.name),
          category: String(prod.category),
          unitPrice,
          qty,
          lineTotal: round2(unitPrice * qty),
          newStock: currentStock - qty,
        });
      }

      const subtotal = round2(resolvedItems.reduce((sum, i) => sum + i.lineTotal, 0));
      const taxRate = settings.taxRate;
      const taxAmount = round2(subtotal * (taxRate / 100));
      const total = round2(subtotal + taxAmount);

      const amountReceived = paymentMethod === 'Efectivo' ? round2(amountReceivedRaw) : total;
      if (paymentMethod === 'Efectivo' && (!Number.isFinite(amountReceived) || amountReceived < total)) {
        throw Object.assign(new Error('El efectivo recibido es menor al total a pagar.'), { status: 400 });
      }
      const changeGiven = paymentMethod === 'Efectivo' ? round2(Math.max(0, amountReceived - total)) : 0;

      const countRow = db.prepare('SELECT COUNT(*) as count FROM sales').get() as { count: number };
      const folio = `V-${1001 + countRow.count}`;
      const saleId = makeId('sale');
      const now = new Date().toISOString();
      const itemCount = resolvedItems.reduce((sum, i) => sum + i.qty, 0);
      const topItem = [...resolvedItems].sort((a, b) => b.lineTotal - a.lineTotal)[0];

      db.prepare(`
        INSERT INTO sales (
          id, folio, seller_uid, seller_name, customer_name, payment_method,
          subtotal, tax_rate, tax_amount, total, amount_received, change_given,
          item_count, primary_category, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?)
      `).run(
        saleId,
        folio,
        user.uid,
        user.displayName,
        customerName,
        paymentMethod,
        subtotal,
        taxRate,
        taxAmount,
        total,
        amountReceived,
        changeGiven,
        itemCount,
        topItem.category,
        now
      );

      const insertItem = db.prepare(`
        INSERT INTO sale_items (id, sale_id, product_id, sku, name, category, unit_price, qty, line_total, seller_uid)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const decStock = db.prepare('UPDATE products SET stock = ?, updated_at = ? WHERE id = ?');

      const createdItems = resolvedItems.map((item, idx) => {
        const itemId = `item_${idx + 1}_${saleId.slice(-8)}`;
        insertItem.run(
          itemId,
          saleId,
          item.productId,
          item.sku,
          item.name,
          item.category,
          item.unitPrice,
          item.qty,
          item.lineTotal,
          user.uid
        );
        decStock.run(item.newStock, now, item.productId);
        return {
          id: itemId,
          saleId,
          productId: item.productId,
          sku: item.sku,
          name: item.name,
          category: item.category,
          unitPrice: item.unitPrice,
          qty: item.qty,
          lineTotal: item.lineTotal,
          sellerUid: user.uid,
        };
      });

      const saleRow = db.prepare('SELECT * FROM sales WHERE id = ?').get(saleId) as Record<string, unknown>;
      return {
        ...mapSaleRow(saleRow),
        items: createdItems,
      };
    });

    try {
      const completed = runCheckout();
      res.status(201).json({ sale: completed });
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status || 500;
      const message = err instanceof Error ? err.message : 'Error al registrar la venta.';
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/sales/:id/items', requireAuth, (req: AuthedRequest, res) => {
    const saleId = String(req.params.id || '');
    const sale = db
      .prepare('SELECT seller_uid FROM sales WHERE id = ?')
      .get(saleId) as { seller_uid: string } | undefined;

    if (!sale) {
      res.status(404).json({ error: 'Venta no encontrada.' });
      return;
    }

    if (req.user!.role !== 'admin' && sale.seller_uid !== req.user!.uid) {
      res.status(403).json({ error: 'No tienes permiso para ver este ticket.' });
      return;
    }

    const rows = db
      .prepare('SELECT * FROM sale_items WHERE sale_id = ?')
      .all(saleId) as Record<string, unknown>[];
    res.json({ items: rows.map(mapSaleItemRow) });
  });

  // -------------------------------------------------------------------------
  // Staff Management (Admin Only)
  // -------------------------------------------------------------------------
  app.post('/api/staff', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const displayName = String(req.body?.displayName ?? '');
    const username = String(req.body?.username ?? '');
    const password = String(req.body?.password ?? '');
    const role: UserRole = req.body?.role === 'admin' ? 'admin' : 'vendedor';
    const validShifts: ShiftType[] = ['Completo', 'Matutino', 'Vespertino', 'Nocturno'];
    const shift: ShiftType = validShifts.includes(req.body?.shift) ? req.body.shift : 'Matutino';

    const check = validateCredentials({ username, password, displayName });
    if (!check.valid || !check.username || !check.displayName) {
      res.status(400).json({ error: check.error || 'Datos de empleado inválidos.' });
      return;
    }

    const now = new Date().toISOString();
    const id = makeId('usr');

    try {
      db.prepare(`
        INSERT INTO users (id, username, display_name, password_hash, role, shift, active, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
      `).run(id, check.username, check.displayName, hashPassword(password), role, shift, now, now);

      const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUserRow;
      res.status(201).json({ user: mapUserRow(created) });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('UNIQUE')) {
        res.status(409).json({ error: `El usuario @${check.username} ya existe.` });
        return;
      }
      res.status(500).json({ error: 'Error al crear el empleado.' });
    }
  });

  app.patch('/api/staff/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const targetId = String(req.params.id || '');
    if (targetId === req.user!.uid) {
      res.status(400).json({ error: 'No puedes modificar el rol o estado de tu propia cuenta activa.' });
      return;
    }

    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as DbUserRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Empleado no encontrado.' });
      return;
    }

    const nextRole: UserRole =
      req.body?.role === 'admin' || req.body?.role === 'vendedor' ? req.body.role : existing.role;
    const nextActive = typeof req.body?.active === 'boolean' ? (req.body.active ? 1 : 0) : existing.active;
    const now = new Date().toISOString();

    if (typeof req.body?.password === 'string' && req.body.password.length > 0) {
      if (req.body.password.length < CONSTRAINTS.PASSWORD_MIN || req.body.password.length > CONSTRAINTS.PASSWORD_MAX) {
        res.status(400).json({
          error: `La contraseña debe tener entre ${CONSTRAINTS.PASSWORD_MIN} y ${CONSTRAINTS.PASSWORD_MAX} caracteres.`,
        });
        return;
      }
      db.prepare(
        'UPDATE users SET role = ?, active = ?, password_hash = ?, updated_at = ? WHERE id = ?'
      ).run(nextRole, nextActive, hashPassword(req.body.password), now, targetId);
    } else {
      db.prepare('UPDATE users SET role = ?, active = ?, updated_at = ? WHERE id = ?').run(
        nextRole,
        nextActive,
        now,
        targetId
      );
    }

    // Revoke active sessions if suspended
    if (nextActive === 0) {
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
    }

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as DbUserRow;
    res.json({ user: mapUserRow(updated) });
  });

  // -------------------------------------------------------------------------
  // Cash Cuts (Corte de Caja — Admin Only)
  // -------------------------------------------------------------------------
  app.post('/api/cash-cuts', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const user = req.user!;
    const periodLabel = sanitizeString(
      String(req.body?.periodLabel || 'Corte de Turno'),
      CONSTRAINTS.PERIOD_LABEL_MAX
    );
    const notes = sanitizeString(String(req.body?.notes || ''), CONSTRAINTS.NOTES_MAX);
    const countedCash = Number(req.body?.countedCash);

    if (!Number.isFinite(countedCash) || countedCash < 0) {
      res.status(400).json({ error: 'Captura un monto válido de efectivo contado.' });
      return;
    }

    // Authoritatively recompute open period sales on server since last cut
    const lastCut = db
      .prepare('SELECT created_at FROM cash_cuts ORDER BY created_at DESC LIMIT 1')
      .get() as { created_at: string } | undefined;

    const openSales = lastCut
      ? (db
          .prepare('SELECT payment_method, total FROM sales WHERE created_at > ?')
          .all(lastCut.created_at) as { payment_method: string; total: number }[])
      : (db.prepare('SELECT payment_method, total FROM sales').all() as {
          payment_method: string;
          total: number;
        }[]);

    let totalEfectivo = 0;
    let totalTarjeta = 0;
    let totalTransferencia = 0;
    for (const s of openSales) {
      if (s.payment_method === 'Efectivo') totalEfectivo += Number(s.total);
      else if (s.payment_method === 'Tarjeta') totalTarjeta += Number(s.total);
      else totalTransferencia += Number(s.total);
    }

    totalEfectivo = round2(totalEfectivo);
    totalTarjeta = round2(totalTarjeta);
    totalTransferencia = round2(totalTransferencia);
    const grossTotal = round2(totalEfectivo + totalTarjeta + totalTransferencia);
    const expectedCash = totalEfectivo;
    const difference = round2(countedCash - expectedCash);

    const cutId = makeId('cut');
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO cash_cuts (
        id, closed_by_uid, closed_by_name, period_label, sales_count,
        total_efectivo, total_tarjeta, total_transferencia, gross_total,
        expected_cash, counted_cash, difference, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      cutId,
      user.uid,
      user.displayName,
      periodLabel,
      openSales.length,
      totalEfectivo,
      totalTarjeta,
      totalTransferencia,
      grossTotal,
      expectedCash,
      round2(countedCash),
      difference,
      notes,
      now
    );

    const created = db.prepare('SELECT * FROM cash_cuts WHERE id = ?').get(cutId) as Record<string, unknown>;
    res.status(201).json({ cashCut: mapCashCutRow(created) });
  });

  // -------------------------------------------------------------------------
  // Store Settings (Admin Only)
  // -------------------------------------------------------------------------
  app.put('/api/settings', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const storeName = sanitizeString(String(req.body?.storeName || 'TechGlass Hardware'), 80);
    const address = sanitizeString(String(req.body?.address || ''), CONSTRAINTS.ADDRESS_MAX);
    const rfc = sanitizeString(String(req.body?.rfc || ''), CONSTRAINTS.RFC_MAX).toUpperCase();
    const taxRate = Number(req.body?.taxRate);
    const lowStockThreshold = Math.trunc(Number(req.body?.lowStockThreshold));
    const ticketFooter = sanitizeString(String(req.body?.ticketFooter || ''), CONSTRAINTS.FOOTER_MAX);

    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > CONSTRAINTS.TAX_RATE_MAX) {
      res.status(400).json({ error: 'El porcentaje de IVA debe estar entre 0% y 50%.' });
      return;
    }
    if (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 1 || lowStockThreshold > 100) {
      res.status(400).json({ error: 'El umbral de stock bajo debe estar entre 1 y 100 unidades.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE settings
      SET store_name = ?, address = ?, rfc = ?, currency = 'MXN', tax_rate = ?, low_stock_threshold = ?, ticket_footer = ?, updated_by_uid = ?, updated_at = ?
      WHERE id = 'store'
    `).run(
      storeName,
      address,
      rfc,
      round2(taxRate),
      lowStockThreshold,
      ticketFooter,
      req.user!.uid,
      now
    );

    const updated = db
      .prepare("SELECT * FROM settings WHERE id = 'store'")
      .get() as Record<string, unknown>;
    res.json({ settings: mapSettingsRow(updated) });
  });

  // -------------------------------------------------------------------------
  // Frontend Serving (Vite Dev Middleware or Production dist/)
  // -------------------------------------------------------------------------
  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TechGlass POS (SQLite) running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
