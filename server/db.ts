import fs from 'node:fs';
import path from 'node:path';
import { createClient, type Client } from '@libsql/client';
import {
  INITIAL_ORDERS,
  INITIAL_PRODUCTION_TASKS,
  INITIAL_PRODUCTS,
  INITIAL_RAW_MATERIALS,
  INITIAL_SHOPS,
} from '../src/data/seedData.ts';
import { hashPassword } from './auth.ts';

let clientInstance: Client | null = null;
let clientUrlCache: string | null = null;
let initPromise: Promise<void> | null = null;

const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

export function parseDateToUtcIso(value: string, fallbackIso?: string): string {
  const trimmed = value.trim();
  if (!trimmed) return fallbackIso ?? new Date().toISOString();

  // Direct ISO date (YYYY-MM-DD) or ISO timestamp
  if (/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(trimmed)) {
    const parsed = new Date(
      trimmed.length === 10 ? `${trimmed}T00:00:00.000Z` : trimmed
    );
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }

  // Display format used across Marketlane seed data: "Dec 9, 2026 · 10:20 AM"
  const match = trimmed.match(
    /^([A-Za-z]{3})\s+(\d{1,2}),\s+(\d{4})(?:\s*[·•,-]?\s*(\d{1,2}):(\d{2})\s*(AM|PM))?$/i
  );
  if (match) {
    const monthIdx = MONTHS[match[1].toLowerCase()];
    const day = Number(match[2]);
    const year = Number(match[3]);
    let hour = match[4] ? Number(match[4]) : 0;
    const minute = match[5] ? Number(match[5]) : 0;
    const meridiem = match[6]?.toUpperCase();

    if (meridiem === 'PM' && hour < 12) hour += 12;
    if (meridiem === 'AM' && hour === 12) hour = 0;

    if (monthIdx !== undefined) {
      return new Date(Date.UTC(year, monthIdx, day, hour, minute, 0)).toISOString();
    }
  }

  const generic = new Date(trimmed);
  if (!Number.isNaN(generic.getTime())) {
    return generic.toISOString();
  }

  return fallbackIso ?? new Date().toISOString();
}

function resolveDatabaseConfig(): { url: string; authToken?: string } {
  const configuredUrl = process.env.TURSO_DATABASE_URL?.trim();
  if (configuredUrl) {
    const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
    return {
      url: configuredUrl,
      ...(authToken ? { authToken } : {}),
    };
  }

  if (process.env.VERCEL === '1') {
    throw new Error(
      'TURSO_DATABASE_URL must be configured when running on Vercel.'
    );
  }

  const localDir = path.resolve(process.cwd(), 'data');
  if (!fs.existsSync(localDir)) {
    fs.mkdirSync(localDir, { recursive: true });
  }
  const dbPath = path.join(localDir, 'marketlane.db');
  return { url: `file:${dbPath}` };
}

export function getDbClient(): Client {
  const config = resolveDatabaseConfig();
  if (clientInstance && clientUrlCache === config.url) {
    return clientInstance;
  }
  clientInstance = createClient(config);
  clientUrlCache = config.url;
  initPromise = null;
  return clientInstance;
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL CHECK (role IN ('customer', 'admin')),
    shop_id TEXT,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS shops (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    is_accepting_orders INTEGER NOT NULL DEFAULT 1,
    data_json TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS raw_materials (
    id TEXT PRIMARY KEY,
    shop_id TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    quantity REAL NOT NULL,
    unit TEXT NOT NULL,
    par_level REAL NOT NULL,
    supplier TEXT NOT NULL,
    last_restocked TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (shop_id) REFERENCES shops(id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_raw_materials_shop ON raw_materials(shop_id)`,
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    shop_id TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    product_type TEXT NOT NULL CHECK (product_type IN ('Ready-Made', 'Made-to-Order')),
    price REAL NOT NULL,
    unit_label TEXT NOT NULL,
    short_description TEXT NOT NULL,
    full_description TEXT NOT NULL,
    image_url TEXT,
    visual_motif TEXT NOT NULL,
    popular INTEGER NOT NULL DEFAULT 0,
    is_available INTEGER NOT NULL DEFAULT 1,
    stock_count REAL,
    low_stock_threshold REAL,
    batch_baked_at TEXT,
    lead_time_hours REAL,
    customizable_prompt TEXT,
    recipe_json TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (shop_id) REFERENCES shops(id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_products_shop ON products(shop_id)`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_number TEXT NOT NULL UNIQUE,
    shop_id TEXT NOT NULL,
    shop_name TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    items_json TEXT NOT NULL,
    total_amount REAL NOT NULL,
    status TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'Pay at Pickup',
    pickup_date TEXT NOT NULL,
    pickup_slot TEXT NOT NULL,
    created_at TEXT NOT NULL,
    created_at_iso TEXT NOT NULL,
    notes TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (shop_id) REFERENCES shops(id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_orders_shop_status ON orders(shop_id, status)`,
  `CREATE TABLE IF NOT EXISTS production_tasks (
    id TEXT PRIMARY KEY,
    task_code TEXT NOT NULL,
    shop_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    product_type TEXT NOT NULL,
    quantity REAL NOT NULL,
    order_number TEXT,
    scheduled_window TEXT NOT NULL,
    status TEXT NOT NULL,
    recipe_breakdown_json TEXT NOT NULL,
    baker_notes TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (shop_id) REFERENCES shops(id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_production_tasks_shop ON production_tasks(shop_id)`,
];

async function runSchemaAndSeed(db: Client): Promise<void> {
  for (const sql of SCHEMA_STATEMENTS) {
    await db.execute(sql);
  }

  const seededRow = await db.execute({
    sql: `SELECT value FROM app_meta WHERE key = ? LIMIT 1`,
    args: ['seeded_v1'],
  });

  if (seededRow.rows.length > 0 && seededRow.rows[0].value === 'true') {
    return;
  }

  const nowIso = new Date().toISOString();
  const baseDemoPassword = process.env.SEED_ACCOUNT_PASSWORD?.trim() || 'demo123';
  const defaultUsers = [
    {
      id: 'user-cust-1',
      name: 'Clara Vance',
      email: 'customer@geteasily.demo',
      role: 'customer',
      shopId: null,
      password: process.env.CUSTOMER_DEFAULT_PASSWORD?.trim() || baseDemoPassword,
    },
    {
      id: 'user-admin-dc',
      name: 'Hannah Reid',
      email: 'admin@dailycrumb.demo',
      role: 'admin',
      shopId: 'daily-crumb',
      password: process.env.ADMIN_DAILY_CRUMB_PASSWORD?.trim() || baseDemoPassword,
    },
    {
      id: 'user-admin-bt',
      name: 'Liam Patel',
      email: 'admin@beantheory.demo',
      role: 'admin',
      shopId: 'bean-theory',
      password: process.env.ADMIN_BEAN_THEORY_PASSWORD?.trim() || baseDemoPassword,
    },
  ];

  for (const account of defaultUsers) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO users (id, name, email, role, shop_id, password_hash, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        account.id,
        account.name,
        account.email.toLowerCase(),
        account.role,
        account.shopId,
        hashPassword(account.password),
        nowIso,
      ],
    });
  }

  for (let i = 0; i < INITIAL_SHOPS.length; i += 1) {
    const shop = INITIAL_SHOPS[i];
    await db.execute({
      sql: `INSERT OR IGNORE INTO shops (id, slug, name, category, is_accepting_orders, data_json, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        shop.id,
        shop.slug,
        shop.name,
        shop.category,
        shop.isAcceptingOrders ? 1 : 0,
        JSON.stringify(shop),
        i,
      ],
    });
  }

  for (let i = 0; i < INITIAL_RAW_MATERIALS.length; i += 1) {
    const mat = INITIAL_RAW_MATERIALS[i];
    await db.execute({
      sql: `INSERT OR IGNORE INTO raw_materials
            (id, shop_id, name, category, quantity, unit, par_level, supplier, last_restocked, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        mat.id,
        mat.shopId,
        mat.name,
        mat.category,
        mat.quantity,
        mat.unit,
        mat.parLevel,
        mat.supplier,
        mat.lastRestocked,
        i,
      ],
    });
  }

  for (let i = 0; i < INITIAL_PRODUCTS.length; i += 1) {
    const prod = INITIAL_PRODUCTS[i];
    await db.execute({
      sql: `INSERT OR IGNORE INTO products
            (id, shop_id, name, category, product_type, price, unit_label, short_description, full_description,
             image_url, visual_motif, popular, is_available, stock_count, low_stock_threshold, batch_baked_at,
             lead_time_hours, customizable_prompt, recipe_json, sort_order, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        prod.id,
        prod.shopId,
        prod.name,
        prod.category,
        prod.productType,
        prod.price,
        prod.unitLabel,
        prod.shortDescription,
        prod.fullDescription,
        prod.imageUrl ?? null,
        prod.visualMotif,
        prod.popular ? 1 : 0,
        prod.isAvailable ? 1 : 0,
        prod.stockCount ?? null,
        prod.lowStockThreshold ?? null,
        prod.batchBakedAt ?? null,
        prod.leadTimeHours ?? null,
        prod.customizablePrompt ?? null,
        prod.recipe ? JSON.stringify(prod.recipe) : null,
        i,
        nowIso,
      ],
    });
  }

  for (let i = 0; i < INITIAL_ORDERS.length; i += 1) {
    const order = INITIAL_ORDERS[i];
    const createdAtIso = parseDateToUtcIso(order.createdAt, nowIso);
    const defaultPaymentStatus =
      order.status === 'Picked Up' ? 'Paid' : 'Pay at Pickup';
    await db.execute({
      sql: `INSERT OR IGNORE INTO orders
            (id, order_number, shop_id, shop_name, customer_name, customer_email, customer_phone,
             items_json, total_amount, status, payment_status, pickup_date, pickup_slot,
             created_at, created_at_iso, notes, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        order.id,
        order.orderNumber,
        order.shopId,
        order.shopName,
        order.customerName,
        order.customerEmail,
        order.customerPhone,
        JSON.stringify(order.items),
        order.totalAmount,
        order.status,
        order.paymentStatus ?? defaultPaymentStatus,
        order.pickupDate,
        order.pickupSlot,
        order.createdAt,
        createdAtIso,
        order.notes ?? null,
        i,
      ],
    });
  }

  for (let i = 0; i < INITIAL_PRODUCTION_TASKS.length; i += 1) {
    const task = INITIAL_PRODUCTION_TASKS[i];
    await db.execute({
      sql: `INSERT OR IGNORE INTO production_tasks
            (id, task_code, shop_id, product_id, product_name, product_type, quantity,
             order_number, scheduled_window, status, recipe_breakdown_json, baker_notes, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        task.id,
        task.taskCode,
        task.shopId,
        task.productId,
        task.productName,
        task.productType,
        task.quantity,
        task.orderNumber ?? null,
        task.scheduledWindow,
        task.status,
        JSON.stringify(task.recipeBreakdown),
        task.bakerNotes ?? null,
        i,
      ],
    });
  }

  await db.execute({
    sql: `INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)`,
    args: ['revision', '1'],
  });
  await db.execute({
    sql: `INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)`,
    args: ['order_seq', String(1049 + INITIAL_ORDERS.length)],
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)`,
    args: ['seeded_v1', 'true'],
  });
}

export async function ensureDb(): Promise<Client> {
  const db = getDbClient();
  if (!initPromise) {
    initPromise = runSchemaAndSeed(db).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return db;
}

export async function bumpRevision(db: Client): Promise<string> {
  const next = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  await db.execute({
    sql: `INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)`,
    args: ['revision', next],
  });
  return next;
}

export async function readRevision(db: Client): Promise<string> {
  const res = await db.execute({
    sql: `SELECT value FROM app_meta WHERE key = ? LIMIT 1`,
    args: ['revision'],
  });
  return res.rows.length > 0 ? String(res.rows[0].value) : '1';
}

export function resetDbHandleForTests(): void {
  if (clientInstance) {
    clientInstance.close();
  }
  clientInstance = null;
  clientUrlCache = null;
  initPromise = null;
}
