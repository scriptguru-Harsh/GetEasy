import crypto from 'node:crypto';
import type { Row } from '@libsql/client';
import type {
  AuthUser,
  CartItem,
  MarketplaceCategory,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  ProductionStatus,
  ProductionTask,
  ProductType,
  RawMaterial,
  RecipeIngredient,
  Shop,
  UserRole,
  VisualMotif,
} from '../src/types/marketplace.ts';
import { calculateProducibleCapacity } from '../src/utils/capacity.ts';
import {
  hashPassword,
  signSessionTokenPersistent,
  verifyPassword,
} from './auth.ts';
import {
  bumpRevision,
  ensureDb,
  parseDateToUtcIso,
  readRevision,
} from './db.ts';
import { tryServerSideSheetSync } from './googleSheets.ts';

export class ServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = 'BAD_REQUEST') {
    super(message);
    this.name = 'ServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const ALLOWED_CATEGORIES: Exclude<MarketplaceCategory, 'All'>[] = [
  'Bakery',
  'Coffee & Beverages',
  'Flowers',
  'Desserts',
  'Gifts & Handmade',
  'Home & Lifestyle',
  'Beauty & Cosmetic',
  'Jewelry & Accessories',
  'Clothing & Accessories',
  'Pets & Products',
  'Furniture & Decor',
  'Baby Fashion & Products',
];

const ALLOWED_ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'In Production',
  'Ready for Pickup',
  'Picked Up',
];

const ALLOWED_PRODUCTION_STATUSES: ProductionStatus[] = [
  'Queued',
  'In Progress',
  'Completed',
];

const ALLOWED_VISUAL_MOTIFS: Set<VisualMotif> = new Set([
  'sourdough',
  'croissant',
  'cardamom',
  'cake',
  'tart',
  'focaccia',
  'espresso',
  'pourover',
  'matcha',
  'bouquet',
  'wreath',
  'vase',
  'mug',
  'candle',
  'giftbox',
  'linen',
  'cosmetics',
  'jewelry',
  'clothing',
  'pets',
  'metalart',
  'baby',
]);

const UNIT_ALIASES: Record<string, string> = {
  kg: 'kg',
  kgs: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  g: 'g',
  gm: 'g',
  gms: 'g',
  gram: 'g',
  grams: 'g',
  l: 'L',
  lt: 'L',
  ltr: 'L',
  liter: 'L',
  liters: 'L',
  litre: 'L',
  litres: 'L',
  ml: 'ml',
  milliliter: 'ml',
  milliliters: 'ml',
  millilitre: 'ml',
  millilitres: 'ml',
  doz: 'doz',
  dozen: 'doz',
  dozens: 'doz',
  pod: 'pods',
  pods: 'pods',
  bag: 'bags',
  bags: 'bags',
  tin: 'tins',
  tins: 'tins',
  box: 'boxes',
  boxes: 'boxes',
  loaf: 'loaves',
  loaves: 'loaves',
  slab: 'slabs',
  slabs: 'slabs',
  unit: 'units',
  units: 'units',
  pc: 'units',
  pcs: 'units',
  piece: 'units',
  pieces: 'units',
  each: 'units',
  ea: 'units',
  lb: 'lb',
  lbs: 'lb',
  pound: 'lb',
  pounds: 'lb',
  oz: 'oz',
  ounce: 'oz',
  ounces: 'oz',
};

const GENERIC_COUNT_UNITS = new Set(['units']);

function safeJsonParse<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string' || !value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function rowToShop(row: Row): Shop {
  const parsed = safeJsonParse<Shop>(row.data_json, {} as Shop);
  return {
    ...parsed,
    id: String(row.id ?? '').trim(),
    slug: String(row.slug ?? '').trim(),
    name: String(row.name ?? parsed.name ?? 'Shop'),
    category: String(row.category ?? parsed.category ?? 'Bakery') as Exclude<
      MarketplaceCategory,
      'All'
    >,
    isAcceptingOrders: Number(row.is_accepting_orders) === 1,
  };
}

function rowToRawMaterial(row: Row): RawMaterial {
  return {
    id: String(row.id ?? '').trim(),
    shopId: String(row.shop_id ?? '').trim(),
    name: String(row.name ?? ''),
    category: String(row.category ?? 'Pantry'),
    quantity: Number(row.quantity ?? 0),
    unit: String(row.unit ?? 'units'),
    parLevel: Number(row.par_level ?? 0),
    supplier: String(row.supplier ?? ''),
    lastRestocked: String(row.last_restocked ?? 'Today'),
  };
}

function rowToProduct(row: Row): Product {
  const recipe =
    row.recipe_json !== null && row.recipe_json !== undefined
      ? safeJsonParse<RecipeIngredient[]>(row.recipe_json, [])
      : undefined;

  return {
    id: String(row.id ?? '').trim(),
    shopId: String(row.shop_id ?? '').trim(),
    name: String(row.name ?? ''),
    category: String(row.category ?? 'Bakery') as Exclude<MarketplaceCategory, 'All'>,
    productType: String(row.product_type ?? 'Ready-Made') as ProductType,
    price: Number(row.price ?? 0),
    unitLabel: String(row.unit_label ?? 'Per item'),
    shortDescription: String(row.short_description ?? ''),
    fullDescription: String(row.full_description ?? ''),
    ...(row.image_url ? { imageUrl: String(row.image_url) } : {}),
    visualMotif: String(row.visual_motif ?? 'sourdough') as VisualMotif,
    popular: Number(row.popular) === 1,
    isAvailable: Number(row.is_available) === 1,
    ...(row.stock_count !== null && row.stock_count !== undefined
      ? { stockCount: Number(row.stock_count) }
      : {}),
    ...(row.low_stock_threshold !== null && row.low_stock_threshold !== undefined
      ? { lowStockThreshold: Number(row.low_stock_threshold) }
      : {}),
    ...(row.batch_baked_at ? { batchBakedAt: String(row.batch_baked_at) } : {}),
    ...(row.lead_time_hours !== null && row.lead_time_hours !== undefined
      ? { leadTimeHours: Number(row.lead_time_hours) }
      : {}),
    ...(row.customizable_prompt
      ? { customizablePrompt: String(row.customizable_prompt) }
      : {}),
    ...(recipe !== undefined ? { recipe } : {}),
  };
}

function rowToOrder(row: Row): Order {
  return {
    id: String(row.id ?? '').trim(),
    orderNumber: String(row.order_number ?? ''),
    shopId: String(row.shop_id ?? '').trim(),
    shopName: String(row.shop_name ?? ''),
    customerName: String(row.customer_name ?? ''),
    customerEmail: String(row.customer_email ?? ''),
    customerPhone: String(row.customer_phone ?? ''),
    items: safeJsonParse<OrderItem[]>(row.items_json, []),
    totalAmount: Number(row.total_amount ?? 0),
    status: String(row.status ?? 'Pending') as OrderStatus,
    paymentStatus: row.payment_status
      ? String(row.payment_status)
      : 'Pay at Pickup',
    pickupDate: String(row.pickup_date ?? ''),
    pickupSlot: String(row.pickup_slot ?? ''),
    createdAt: String(row.created_at ?? ''),
    createdAtIso: String(row.created_at_iso ?? ''),
    ...(row.notes ? { notes: String(row.notes) } : {}),
  };
}

function rowToProductionTask(row: Row): ProductionTask {
  return {
    id: String(row.id ?? '').trim(),
    taskCode: String(row.task_code ?? ''),
    shopId: String(row.shop_id ?? '').trim(),
    productId: String(row.product_id ?? '').trim(),
    productName: String(row.product_name ?? ''),
    productType: String(row.product_type ?? 'Made-to-Order') as ProductType,
    quantity: Number(row.quantity ?? 1),
    ...(row.order_number ? { orderNumber: String(row.order_number) } : {}),
    scheduledWindow: String(row.scheduled_window ?? ''),
    status: String(row.status ?? 'Queued') as ProductionStatus,
    recipeBreakdown: safeJsonParse<RecipeIngredient[]>(
      row.recipe_breakdown_json,
      []
    ),
    ...(row.baker_notes ? { bakerNotes: String(row.baker_notes) } : {}),
  };
}

export function sanitizeImageUrl(
  raw: string | undefined,
  options?: { allowEmblem?: boolean }
): string | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (options?.allowEmblem && trimmed === 'emblem:daily-crumb') {
    return trimmed;
  }

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    // Reject invalid URL below
  }

  throw new ServiceError(
    'Invalid image URL. Use an https:// URL, a relative path starting with /, or a PNG/JPEG/WebP image upload.',
    400,
    'INVALID_IMAGE_URL'
  );
}

export function normalizeUnit(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/\.+$/, '');
  if (!cleaned) {
    throw new ServiceError('Unit is required.', 400, 'INVALID_UNIT');
  }
  return UNIT_ALIASES[cleaned] ?? raw.trim();
}

function convertCompatibleQuantity(
  quantity: number,
  fromUnit: string,
  targetUnit: string
): number | null {
  const from = normalizeUnit(fromUnit);
  const target = normalizeUnit(targetUnit);
  if (from.toLowerCase() === target.toLowerCase()) {
    return Number(quantity.toFixed(4));
  }
  if (from === 'g' && target === 'kg') {
    return Number((quantity / 1000).toFixed(4));
  }
  if (from === 'kg' && target === 'g') {
    return Number((quantity * 1000).toFixed(4));
  }
  if (from === 'ml' && target === 'L') {
    return Number((quantity / 1000).toFixed(4));
  }
  if (from === 'L' && target === 'ml') {
    return Number((quantity * 1000).toFixed(4));
  }
  return null;
}

function tokenizeName(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function findMatchingByName<T extends { name: string }>(
  items: T[],
  queryName: string
): { match: T | null; ambiguous: T[] } {
  const normalizedQuery = queryName.trim().toLowerCase();
  if (!normalizedQuery) return { match: null, ambiguous: [] };

  const exact = items.find((i) => i.name.trim().toLowerCase() === normalizedQuery);
  if (exact) return { match: exact, ambiguous: [] };

  const queryTokens = tokenizeName(normalizedQuery);
  if (queryTokens.length === 0) return { match: null, ambiguous: [] };

  const tokenMatches = items.filter((item) => {
    const itemTokens = new Set(tokenizeName(item.name));
    return queryTokens.every((tok) => itemTokens.has(tok));
  });

  if (tokenMatches.length === 1) {
    return { match: tokenMatches[0], ambiguous: [] };
  }
  if (tokenMatches.length > 1) {
    return { match: null, ambiguous: tokenMatches };
  }

  // Also check singular/plural tolerance on the last word (e.g. "egg" -> "eggs", "fig" -> "figs")
  const singularMatches = items.filter((item) => {
    const itemTokens = tokenizeName(item.name);
    return queryTokens.every((qt) =>
      itemTokens.some(
        (it) =>
          it === qt ||
          (qt.length >= 3 && (it === `${qt}s` || it === `${qt}es` || qt === `${it}s`))
      )
    );
  });

  if (singularMatches.length === 1) {
    return { match: singularMatches[0], ambiguous: [] };
  }
  if (singularMatches.length > 1) {
    return { match: null, ambiguous: singularMatches };
  }

  return { match: null, ambiguous: [] };
}

export function normalizeProductType(input: string): ProductType {
  const key = input.trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (key === 'ready-made' || key === 'readymade') return 'Ready-Made';
  if (key === 'made-to-order' || key === 'madetoorder') return 'Made-to-Order';
  throw new ServiceError(
    `Invalid product_type "${input}". Supported values are READY_MADE ("Ready-Made") or MADE_TO_ORDER ("Made-to-Order").`,
    400,
    'INVALID_PRODUCT_TYPE'
  );
}

export function normalizeCategory(
  input: string | undefined,
  fallback: Exclude<MarketplaceCategory, 'All'>
): Exclude<MarketplaceCategory, 'All'> {
  if (!input || !input.trim()) return fallback;
  const cleaned = input.trim().toLowerCase();
  const matched = ALLOWED_CATEGORIES.find((c) => c.toLowerCase() === cleaned);
  if (matched) return matched;

  // Map common bakery sub-category labels into Marketlane's existing bakery/dessert categories
  if (
    ['bread', 'breads', 'loaf', 'loaves', 'pastry', 'pastries', 'viennoiserie', 'baked goods'].includes(
      cleaned
    )
  ) {
    return 'Bakery';
  }
  if (
    ['cake', 'cakes', 'tart', 'tarts', 'dessert', 'patisserie', 'sweet', 'sweets', 'cookies', 'pies'].includes(
      cleaned
    )
  ) {
    return 'Desserts';
  }

  throw new ServiceError(
    `Unsupported category "${input}". Allowed categories: ${ALLOWED_CATEGORIES.join(', ')}.`,
    400,
    'INVALID_CATEGORY'
  );
}

export function parsePreparationTimeHours(
  input: number | string | undefined
): number | undefined {
  if (input === undefined || input === null || input === '') return undefined;
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input < 0) {
      throw new ServiceError(
        'preparation_time must be a non-negative number of hours.',
        400,
        'INVALID_PREP_TIME'
      );
    }
    return Number(input.toFixed(2));
  }

  const trimmed = input.trim().toLowerCase();
  const match = trimmed.match(
    /^(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|d|day|days|m|min|mins|minute|minutes)?$/
  );
  if (!match) {
    throw new ServiceError(
      `Invalid preparation_time "${input}". Provide a number of hours (e.g. 24) or text like "24 hours", "2 days", or "90 minutes".`,
      400,
      'INVALID_PREP_TIME'
    );
  }
  const value = Number(match[1]);
  const unit = match[2] ?? 'hours';
  if (unit.startsWith('d')) return Number((value * 24).toFixed(2));
  if (unit.startsWith('m')) return Number((value / 60).toFixed(2));
  return Number(value.toFixed(2));
}

export function normalizeOrderStatus(input: string): OrderStatus {
  const key = input.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  if (key === 'pending') return 'Pending';
  if (key === 'in production' || key === 'in progress' || key === 'preparing') {
    return 'In Production';
  }
  if (key === 'ready for pickup' || key === 'ready') return 'Ready for Pickup';
  if (key === 'picked up' || key === 'completed' || key === 'fulfilled') {
    return 'Picked Up';
  }
  throw new ServiceError(
    `Invalid order_status "${input}". Supported values: ${ALLOWED_ORDER_STATUSES.join(', ')}.`,
    400,
    'INVALID_ORDER_STATUS'
  );
}

export type SupportedInventoryType = 'RAW_MATERIAL' | 'FINISHED_GOOD';

export function normalizeInventoryType(input: string): SupportedInventoryType {
  const key = input.trim().toLowerCase().replace(/[\s_-]+/g, '_');
  if (
    key === 'raw_material' ||
    key === 'raw_materials' ||
    key === 'raw' ||
    key === 'ingredient' ||
    key === 'ingredients'
  ) {
    return 'RAW_MATERIAL';
  }
  if (
    key === 'finished_good' ||
    key === 'finished_goods' ||
    key === 'finished' ||
    key === 'ready_made' ||
    key === 'readymade'
  ) {
    return 'FINISHED_GOOD';
  }
  throw new ServiceError(
    `Unsupported item_type "${input}". Existing Marketlane inventory supports RAW_MATERIAL (Raw Materials) and FINISHED_GOOD (Ready-Made Finished Goods).`,
    400,
    'INVALID_INVENTORY_TYPE'
  );
}

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return base || 'item';
}

function formatCurrentDisplayDate(date: Date): string {
  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const month = monthNames[date.getUTCMonth()];
  const day = date.getUTCDate();
  const year = date.getUTCFullYear();
  let hours = date.getUTCHours();
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  const meridiem = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${month} ${day}, ${year} · ${hours}:${minutes} ${meridiem}`;
}

function inferBakeryMotif(
  name: string,
  category: Exclude<MarketplaceCategory, 'All'>,
  productType: ProductType,
  shopId: string
): VisualMotif {
  if (shopId === 'bean-theory') return 'pourover';
  const lower = name.toLowerCase();
  if (lower.includes('croissant') || lower.includes('danish') || lower.includes('pastry')) {
    return 'croissant';
  }
  if (lower.includes('tart') || lower.includes('pie') || lower.includes('galette')) {
    return 'tart';
  }
  if (lower.includes('focaccia') || lower.includes('flatbread')) {
    return 'focaccia';
  }
  if (lower.includes('cardamom') || lower.includes('knot') || lower.includes('brioche') || lower.includes('bun')) {
    return 'cardamom';
  }
  if (lower.includes('cake') || lower.includes('torte') || category === 'Desserts') {
    return 'cake';
  }
  return productType === 'Made-to-Order' ? 'cake' : 'sourdough';
}

// ---------------------------------------------------------------------------
// Shop resolution (server-side exclusive binding for The Daily Crumb Bakery)
// ---------------------------------------------------------------------------

export async function resolveDailyCrumbShop(): Promise<Shop> {
  const db = await ensureDb();
  const res = await db.execute({
    sql: `SELECT * FROM shops
          WHERE id = ? OR slug = ? OR lower(name) = lower(?)
          ORDER BY CASE WHEN id = ? THEN 0 ELSE 1 END
          LIMIT 1`,
    args: [
      'daily-crumb',
      'the-daily-crumb-bakery',
      'The Daily Crumb Bakery',
      'daily-crumb',
    ],
  });
  if (res.rows.length === 0) {
    throw new ServiceError(
      'The Daily Crumb Bakery shop record was not found in the database.',
      404,
      'SHOP_NOT_FOUND'
    );
  }
  return rowToShop(res.rows[0]);
}

async function getShopById(shopId: string): Promise<Shop> {
  const db = await ensureDb();
  const res = await db.execute({
    sql: `SELECT * FROM shops WHERE id = ? LIMIT 1`,
    args: [shopId],
  });
  if (res.rows.length === 0) {
    throw new ServiceError('Shop not found.', 404, 'SHOP_NOT_FOUND');
  }
  return rowToShop(res.rows[0]);
}

// ---------------------------------------------------------------------------
// Authentication services
// ---------------------------------------------------------------------------

export async function authenticateUser(
  role: UserRole,
  email: string,
  password: string
): Promise<{ user: AuthUser; token: string; shopName?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    throw new ServiceError(
      'Please enter both your email address and password.',
      400,
      'MISSING_CREDENTIALS'
    );
  }

  const lookupEmail =
    cleanEmail === 'customer@marketlane.demo'
      ? 'customer@geteasily.demo'
      : cleanEmail;

  const db = await ensureDb();
  const res = await db.execute({
    sql: `SELECT id, name, email, role, shop_id, password_hash FROM users WHERE lower(email) = ? LIMIT 1`,
    args: [lookupEmail],
  });

  if (res.rows.length === 0) {
    throw new ServiceError(
      role === 'admin'
        ? `No shop owner account found for "${email.trim()}".`
        : `No account found for "${email.trim()}". Please check your email or sign up for a new account.`,
      401,
      'INVALID_CREDENTIALS'
    );
  }

  const row = res.rows[0];
  const accountRole = String(row.role) as UserRole;

  if (role === 'admin' && accountRole !== 'admin') {
    throw new ServiceError(
      'This email belongs to a customer account. Use the customer login form instead.',
      403,
      'WRONG_ROLE'
    );
  }
  if (role === 'customer' && accountRole === 'admin') {
    throw new ServiceError(
      'This email belongs to a shop owner account. Click "Sign in as Shop Owner" below.',
      403,
      'WRONG_ROLE'
    );
  }

  if (!verifyPassword(password, String(row.password_hash))) {
    throw new ServiceError(
      'Incorrect password. Please check your credentials and try again.',
      401,
      'INVALID_CREDENTIALS'
    );
  }

  const user: AuthUser = {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: accountRole,
    ...(row.shop_id ? { shopId: String(row.shop_id) } : {}),
  };

  let shopName: string | undefined;
  if (user.shopId) {
    const shopRow = await db.execute({
      sql: `SELECT name FROM shops WHERE id = ? LIMIT 1`,
      args: [user.shopId],
    });
    if (shopRow.rows.length > 0) {
      shopName = String(shopRow.rows[0].name);
    }
  }

  return {
    user,
    token: await signSessionTokenPersistent(user),
    ...(shopName ? { shopName } : {}),
  };
}

export async function registerCustomerAccount(
  name: string,
  email: string,
  password: string
): Promise<{ user: AuthUser; token: string }> {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanName || !cleanEmail || !password) {
    throw new ServiceError(
      'Please fill in your full name, email address, and password.',
      400,
      'MISSING_FIELDS'
    );
  }
  if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
    throw new ServiceError(
      'Please enter a valid email address.',
      400,
      'INVALID_EMAIL'
    );
  }
  if (password.length < 4) {
    throw new ServiceError(
      'Password must be at least 4 characters long.',
      400,
      'WEAK_PASSWORD'
    );
  }

  const db = await ensureDb();
  const existing = await db.execute({
    sql: `SELECT id, role FROM users WHERE lower(email) = ? LIMIT 1`,
    args: [cleanEmail],
  });

  if (existing.rows.length > 0) {
    if (String(existing.rows[0].role) === 'admin') {
      throw new ServiceError(
        'That email is reserved for a shop owner account.',
        409,
        'EMAIL_RESERVED'
      );
    }
    throw new ServiceError(
      'An account with this email already exists. Please sign in instead.',
      409,
      'EMAIL_EXISTS'
    );
  }

  const newUser: AuthUser = {
    id: `user-cust-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    name: cleanName,
    email: email.trim(),
    role: 'customer',
  };

  await db.execute({
    sql: `INSERT INTO users (id, name, email, role, shop_id, password_hash, created_at)
          VALUES (?, ?, ?, 'customer', NULL, ?, ?)`,
    args: [
      newUser.id,
      newUser.name,
      cleanEmail,
      hashPassword(password),
      new Date().toISOString(),
    ],
  });

  return {
    user: newUser,
    token: await signSessionTokenPersistent(newUser),
  };
}

// ---------------------------------------------------------------------------
// Snapshot & revision reading (for UI hydration and lightweight polling)
// ---------------------------------------------------------------------------

export async function getCurrentRevision(): Promise<string> {
  const db = await ensureDb();
  return readRevision(db);
}

export async function getScopedMarketplaceState(user: AuthUser | null): Promise<{
  revision: string;
  shops: Shop[];
  products: Product[];
  rawMaterials: RawMaterial[];
  orders: Order[];
  productionTasks: ProductionTask[];
}> {
  const db = await ensureDb();
  const [revision, shopsRes, productsRes] = await Promise.all([
    readRevision(db),
    db.execute(`SELECT * FROM shops ORDER BY sort_order ASC, name ASC`),
    db.execute(`SELECT * FROM products ORDER BY sort_order ASC, created_at DESC`),
  ]);

  let rawMaterials: RawMaterial[] = [];
  let orders: Order[] = [];
  let productionTasks: ProductionTask[] = [];

  if (user?.role === 'admin' && user.shopId?.trim()) {
    const cleanShopId = user.shopId.trim();
    const [rawRes, ordRes, taskRes] = await Promise.all([
      db.execute({
        sql: `SELECT * FROM raw_materials WHERE lower(trim(shop_id)) = lower(?) ORDER BY sort_order ASC, name ASC`,
        args: [cleanShopId],
      }),
      db.execute({
        sql: `SELECT * FROM orders WHERE lower(trim(shop_id)) = lower(?) ORDER BY sort_order ASC, created_at_iso DESC`,
        args: [cleanShopId],
      }),
      db.execute({
        sql: `SELECT * FROM production_tasks WHERE lower(trim(shop_id)) = lower(?) ORDER BY sort_order ASC, id DESC`,
        args: [cleanShopId],
      }),
    ]);
    rawMaterials = rawRes.rows.map(rowToRawMaterial);
    orders = ordRes.rows.map(rowToOrder);
    productionTasks = taskRes.rows.map(rowToProductionTask);
  } else if (user?.role === 'customer') {
    const ordRes = await db.execute({
      sql: `SELECT * FROM orders WHERE lower(customer_email) = ? ORDER BY sort_order ASC, created_at_iso DESC`,
      args: [user.email.trim().toLowerCase()],
    });
    orders = ordRes.rows.map(rowToOrder);
  }

  return {
    revision,
    shops: shopsRes.rows.map(rowToShop),
    products: productsRes.rows.map(rowToProduct),
    rawMaterials,
    orders,
    productionTasks,
  };
}

// ---------------------------------------------------------------------------
// Product services (shared between Admin Panel API & MCP create_product)
// ---------------------------------------------------------------------------

export interface IngredientLinkInput {
  materialId?: string;
  materialName?: string;
  name?: string;
  quantityPerUnit?: number;
  quantity?: number;
  unit?: string;
}

export interface CreateProductInput {
  name: string;
  description?: string;
  shortDescription?: string;
  fullDescription?: string;
  category?: string;
  productType: string;
  price: number;
  unitLabel?: string;
  imageUrl?: string;
  visualMotif?: string;
  popular?: boolean;
  isAvailable?: boolean;
  stockCount?: number;
  lowStockThreshold?: number;
  batchBakedAt?: string;
  preparationTime?: number | string;
  leadTimeHours?: number;
  customizablePrompt?: string;
  ingredients?: IngredientLinkInput[];
  recipe?: IngredientLinkInput[];
}

export async function createProductForShop(
  shopId: string,
  input: CreateProductInput
): Promise<{
  product: Product;
  stockCappedFrom?: number;
  revision: string;
}> {
  const db = await ensureDb();
  const shop = await getShopById(shopId);

  const cleanName = input.name?.trim();
  if (!cleanName) {
    throw new ServiceError('Product name is required.', 400, 'INVALID_NAME');
  }
  if (cleanName.length > 160) {
    throw new ServiceError(
      'Product name must be 160 characters or fewer.',
      400,
      'INVALID_NAME'
    );
  }

  if (typeof input.price !== 'number' || !Number.isFinite(input.price) || input.price <= 0) {
    throw new ServiceError(
      'Product price must be a positive number.',
      400,
      'INVALID_PRICE'
    );
  }

  const productType = normalizeProductType(input.productType);
  const category = normalizeCategory(
    input.category,
    productType === 'Made-to-Order' && shop.id === 'daily-crumb'
      ? 'Desserts'
      : shop.category
  );

  // Duplicate check within the same shop (case-insensitive)
  const dupRes = await db.execute({
    sql: `SELECT id, name FROM products WHERE shop_id = ? AND lower(trim(name)) = lower(trim(?)) LIMIT 1`,
    args: [shop.id, cleanName],
  });
  if (dupRes.rows.length > 0) {
    throw new ServiceError(
      `A product named "${String(dupRes.rows[0].name)}" already exists in ${shop.name} (ID: ${String(dupRes.rows[0].id)}).`,
      409,
      'DUPLICATE_PRODUCT'
    );
  }

  const rawRes = await db.execute({
    sql: `SELECT * FROM raw_materials WHERE shop_id = ? ORDER BY sort_order ASC`,
    args: [shop.id],
  });
  const shopMaterials = rawRes.rows.map(rowToRawMaterial);

  const rawIngredients = input.recipe ?? input.ingredients ?? [];
  const resolvedRecipe: RecipeIngredient[] = [];
  const seenMaterialIds = new Set<string>();

  for (const ing of rawIngredients) {
    const qty = ing.quantityPerUnit ?? ing.quantity;
    if (typeof qty !== 'number' || !Number.isFinite(qty) || qty <= 0) {
      throw new ServiceError(
        `Each ingredient must specify a positive quantity greater than 0.`,
        400,
        'INVALID_INGREDIENT_QUANTITY'
      );
    }

    let matched: RawMaterial | null = null;
    if (ing.materialId?.trim()) {
      matched =
        shopMaterials.find((m) => m.id === ing.materialId!.trim()) ?? null;
      if (!matched) {
        throw new ServiceError(
          `Inventory record "${ing.materialId.trim()}" does not exist for ${shop.name}. Available items: ${shopMaterials
            .map((m) => `${m.name} (${m.id}, ${m.unit})`)
            .join('; ')}.`,
          400,
          'INVALID_INGREDIENT_REFERENCE'
        );
      }
    } else {
      const lookupName = (ing.materialName ?? ing.name ?? '').trim();
      if (!lookupName) {
        throw new ServiceError(
          'Each ingredient must provide a material_id or name matching an existing bakery inventory item.',
          400,
          'INVALID_INGREDIENT_REFERENCE'
        );
      }
      const search = findMatchingByName(shopMaterials, lookupName);
      if (search.ambiguous.length > 0) {
        throw new ServiceError(
          `Ingredient "${lookupName}" matched multiple inventory records in ${shop.name}: ${search.ambiguous
            .map((m) => `${m.name} (${m.id}, ${m.unit})`)
            .join(', ')}. Please specify the exact item name or ID.`,
          400,
          'AMBIGUOUS_INGREDIENT_REFERENCE'
        );
      }
      if (!search.match) {
        throw new ServiceError(
          `Ingredient "${lookupName}" was not found in ${shop.name}'s inventory. Add it first with add_inventory or use one of: ${shopMaterials
            .map((m) => `${m.name} (${m.id}, ${m.unit})`)
            .join('; ')}.`,
          400,
          'INVALID_INGREDIENT_REFERENCE'
        );
      }
      matched = search.match;
    }

    let quantityInStoredUnit = Number(qty.toFixed(4));
    if (ing.unit && ing.unit.trim()) {
      const converted = convertCompatibleQuantity(qty, ing.unit, matched.unit);
      if (converted === null) {
        throw new ServiceError(
          `Unit "${ing.unit}" for ingredient "${matched.name}" is incompatible with its inventory unit "${matched.unit}".`,
          400,
          'INCOMPATIBLE_INGREDIENT_UNIT'
        );
      }
      quantityInStoredUnit = converted;
    }

    if (seenMaterialIds.has(matched.id)) {
      const prev = resolvedRecipe.find((r) => r.materialId === matched!.id);
      if (prev) {
        prev.quantityPerUnit = Number(
          (prev.quantityPerUnit + quantityInStoredUnit).toFixed(4)
        );
      }
    } else {
      seenMaterialIds.add(matched.id);
      resolvedRecipe.push({
        materialId: matched.id,
        materialName: matched.name,
        quantityPerUnit: quantityInStoredUnit,
        unit: matched.unit,
      });
    }
  }

  const fullDescription = (
    input.fullDescription?.trim() ||
    input.description?.trim() ||
    input.shortDescription?.trim() ||
    `Prepared fresh by ${shop.name}.`
  ).slice(0, 1500);

  const shortDescription = (
    input.shortDescription?.trim() ||
    (fullDescription.length > 140
      ? `${fullDescription.slice(0, 137).trimEnd()}...`
      : fullDescription)
  ).slice(0, 280);

  const imageUrl = sanitizeImageUrl(input.imageUrl);

  const visualMotif: VisualMotif =
    input.visualMotif && ALLOWED_VISUAL_MOTIFS.has(input.visualMotif as VisualMotif)
      ? (input.visualMotif as VisualMotif)
      : inferBakeryMotif(cleanName, category, productType, shop.id);

  const unitLabel =
    input.unitLabel?.trim() ||
    (productType === 'Made-to-Order' ? 'Made to order' : 'Per item');

  const leadTimeHours =
    productType === 'Made-to-Order'
      ? (input.leadTimeHours ??
          parsePreparationTimeHours(input.preparationTime) ??
          shop.customOrderLeadHours ??
          24)
      : undefined;

  let stockCount: number | undefined;
  let stockCappedFrom: number | undefined;
  const materialDeductions = new Map<string, number>();

  if (productType === 'Ready-Made') {
    const requestedStock = input.stockCount ?? 0;
    if (!Number.isFinite(requestedStock) || requestedStock < 0) {
      throw new ServiceError(
        'stockCount must be a non-negative number.',
        400,
        'INVALID_STOCK'
      );
    }
    let actualStock = requestedStock;
    if (requestedStock > 0 && resolvedRecipe.length > 0) {
      const cap = calculateProducibleCapacity(
        { recipe: resolvedRecipe },
        shopMaterials
      );
      actualStock = Math.min(requestedStock, cap.maxUnits);
      if (actualStock < requestedStock) {
        stockCappedFrom = requestedStock;
      }
      if (actualStock > 0) {
        for (const ing of resolvedRecipe) {
          materialDeductions.set(
            ing.materialId,
            (materialDeductions.get(ing.materialId) ?? 0) +
              ing.quantityPerUnit * actualStock
          );
        }
      }
    }
    stockCount = actualStock;
  }

  const minSortRes = await db.execute(
    `SELECT COALESCE(MIN(sort_order), 0) AS min_sort FROM products`
  );
  const nextSortOrder = Number(minSortRes.rows[0].min_sort) - 1;
  const nowIso = new Date().toISOString();
  const productId = `prod-${shop.id === 'daily-crumb' ? 'dc' : shop.id}-${slugify(cleanName)}-${crypto.randomBytes(2).toString('hex')}`;

  const newProduct: Product = {
    id: productId,
    shopId: shop.id,
    name: cleanName,
    category,
    productType,
    price: Number(input.price.toFixed(2)),
    unitLabel,
    shortDescription,
    fullDescription,
    ...(imageUrl ? { imageUrl } : {}),
    visualMotif,
    popular: input.popular ?? true,
    isAvailable: input.isAvailable ?? true,
    recipe: resolvedRecipe,
    ...(productType === 'Ready-Made'
      ? {
          stockCount: stockCount ?? 0,
          lowStockThreshold: input.lowStockThreshold ?? 4,
          batchBakedAt:
            input.batchBakedAt?.trim() ||
            (parsePreparationTimeHours(input.preparationTime)
              ? `Prep ${parsePreparationTimeHours(input.preparationTime)}h · Fresh Batch`
              : 'Today · Fresh Batch'),
        }
      : {
          leadTimeHours: leadTimeHours ?? 24,
          customizablePrompt:
            input.customizablePrompt?.trim() || 'Custom preparation notes',
        }),
  };

  for (const [materialId, used] of materialDeductions.entries()) {
    const existingMat = shopMaterials.find((m) => m.id === materialId);
    if (!existingMat) continue;
    const nextQty = Math.max(0, Number((existingMat.quantity - used).toFixed(2)));
    await db.execute({
      sql: `UPDATE raw_materials SET quantity = ? WHERE id = ? AND shop_id = ?`,
      args: [nextQty, materialId, shop.id],
    });
  }

  await db.execute({
    sql: `INSERT INTO products
          (id, shop_id, name, category, product_type, price, unit_label, short_description, full_description,
           image_url, visual_motif, popular, is_available, stock_count, low_stock_threshold, batch_baked_at,
           lead_time_hours, customizable_prompt, recipe_json, sort_order, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      newProduct.id,
      newProduct.shopId,
      newProduct.name,
      newProduct.category,
      newProduct.productType,
      newProduct.price,
      newProduct.unitLabel,
      newProduct.shortDescription,
      newProduct.fullDescription,
      newProduct.imageUrl ?? null,
      newProduct.visualMotif,
      newProduct.popular ? 1 : 0,
      newProduct.isAvailable ? 1 : 0,
      newProduct.stockCount ?? null,
      newProduct.lowStockThreshold ?? null,
      newProduct.batchBakedAt ?? null,
      newProduct.leadTimeHours ?? null,
      newProduct.customizablePrompt ?? null,
      JSON.stringify(newProduct.recipe ?? []),
      nextSortOrder,
      nowIso,
    ],
  });

  const revision = await bumpRevision(db);
  await tryServerSideSheetSync(shop.id);
  return {
    product: newProduct,
    ...(stockCappedFrom !== undefined ? { stockCappedFrom } : {}),
    revision,
  };
}

export async function updateProductForShop(
  shopId: string,
  productId: string,
  patch: Partial<Product>
): Promise<{ product: Product; revision: string }> {
  const db = await ensureDb();
  const res = await db.execute({
    sql: `SELECT * FROM products WHERE id = ? AND shop_id = ? LIMIT 1`,
    args: [productId, shopId],
  });
  if (res.rows.length === 0) {
    throw new ServiceError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
  }
  const existing = rowToProduct(res.rows[0]);

  const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
  if (!nextName) {
    throw new ServiceError('Product name cannot be empty.', 400, 'INVALID_NAME');
  }
  const nextPrice = patch.price !== undefined ? Number(patch.price) : existing.price;
  if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
    throw new ServiceError(
      'Product price must be a positive number.',
      400,
      'INVALID_PRICE'
    );
  }
  const nextType =
    patch.productType !== undefined
      ? normalizeProductType(patch.productType)
      : existing.productType;
  const nextCategory =
    patch.category !== undefined
      ? normalizeCategory(patch.category, existing.category)
      : existing.category;
  const nextImageUrl =
    patch.imageUrl !== undefined
      ? sanitizeImageUrl(patch.imageUrl)
      : existing.imageUrl;
  const nextMotif =
    patch.visualMotif && ALLOWED_VISUAL_MOTIFS.has(patch.visualMotif)
      ? patch.visualMotif
      : existing.visualMotif;

  const updated: Product = {
    ...existing,
    name: nextName,
    category: nextCategory,
    productType: nextType,
    price: Number(nextPrice.toFixed(2)),
    unitLabel:
      patch.unitLabel !== undefined ? patch.unitLabel.trim() || existing.unitLabel : existing.unitLabel,
    shortDescription:
      patch.shortDescription !== undefined
        ? patch.shortDescription.trim()
        : existing.shortDescription,
    fullDescription:
      patch.fullDescription !== undefined
        ? patch.fullDescription.trim()
        : existing.fullDescription,
    imageUrl: nextImageUrl,
    visualMotif: nextMotif,
    popular: patch.popular !== undefined ? Boolean(patch.popular) : existing.popular,
    isAvailable:
      patch.isAvailable !== undefined ? Boolean(patch.isAvailable) : existing.isAvailable,
    stockCount:
      nextType === 'Ready-Made'
        ? patch.stockCount !== undefined
          ? Math.max(0, Number(patch.stockCount))
          : existing.stockCount ?? 0
        : undefined,
    lowStockThreshold:
      nextType === 'Ready-Made'
        ? patch.lowStockThreshold !== undefined
          ? Math.max(0, Number(patch.lowStockThreshold))
          : existing.lowStockThreshold ?? 4
        : undefined,
    batchBakedAt:
      nextType === 'Ready-Made'
        ? patch.batchBakedAt !== undefined
          ? patch.batchBakedAt.trim()
          : existing.batchBakedAt
        : undefined,
    leadTimeHours:
      nextType === 'Made-to-Order'
        ? patch.leadTimeHours !== undefined
          ? Math.max(0, Number(patch.leadTimeHours))
          : existing.leadTimeHours ?? 24
        : undefined,
    customizablePrompt:
      nextType === 'Made-to-Order'
        ? patch.customizablePrompt !== undefined
          ? patch.customizablePrompt.trim()
          : existing.customizablePrompt
        : undefined,
    recipe: patch.recipe !== undefined ? patch.recipe : existing.recipe,
  };

  await db.execute({
    sql: `UPDATE products
          SET name = ?, category = ?, product_type = ?, price = ?, unit_label = ?,
              short_description = ?, full_description = ?, image_url = ?, visual_motif = ?,
              popular = ?, is_available = ?, stock_count = ?, low_stock_threshold = ?,
              batch_baked_at = ?, lead_time_hours = ?, customizable_prompt = ?, recipe_json = ?
          WHERE id = ? AND shop_id = ?`,
    args: [
      updated.name,
      updated.category,
      updated.productType,
      updated.price,
      updated.unitLabel,
      updated.shortDescription,
      updated.fullDescription,
      updated.imageUrl ?? null,
      updated.visualMotif,
      updated.popular ? 1 : 0,
      updated.isAvailable ? 1 : 0,
      updated.stockCount ?? null,
      updated.lowStockThreshold ?? null,
      updated.batchBakedAt ?? null,
      updated.leadTimeHours ?? null,
      updated.customizablePrompt ?? null,
      updated.recipe ? JSON.stringify(updated.recipe) : null,
      productId,
      shopId,
    ],
  });

  const revision = await bumpRevision(db);
  await tryServerSideSheetSync(shopId);
  return { product: updated, revision };
}

export async function deleteProductForShop(
  shopId: string,
  productId: string
): Promise<{ deletedName: string; revision: string }> {
  const db = await ensureDb();
  const res = await db.execute({
    sql: `SELECT name FROM products WHERE id = ? AND shop_id = ? LIMIT 1`,
    args: [productId, shopId],
  });
  if (res.rows.length === 0) {
    throw new ServiceError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
  }
  const deletedName = String(res.rows[0].name);
  await db.execute({
    sql: `DELETE FROM products WHERE id = ? AND shop_id = ?`,
    args: [productId, shopId],
  });
  const revision = await bumpRevision(db);
  await tryServerSideSheetSync(shopId);
  return { deletedName, revision };
}

export async function toggleProductAvailabilityForShop(
  shopId: string,
  productId: string
): Promise<{ product: Product; revision: string }> {
  const db = await ensureDb();
  const res = await db.execute({
    sql: `SELECT * FROM products WHERE id = ? AND shop_id = ? LIMIT 1`,
    args: [productId, shopId],
  });
  if (res.rows.length === 0) {
    throw new ServiceError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
  }
  const existing = rowToProduct(res.rows[0]);
  const nextAvailable = !existing.isAvailable;
  await db.execute({
    sql: `UPDATE products SET is_available = ? WHERE id = ? AND shop_id = ?`,
    args: [nextAvailable ? 1 : 0, productId, shopId],
  });
  const revision = await bumpRevision(db);
  await tryServerSideSheetSync(shopId);
  return { product: { ...existing, isAvailable: nextAvailable }, revision };
}

// ---------------------------------------------------------------------------
// Inventory services (shared between Admin Inventory API & MCP add_inventory)
// ---------------------------------------------------------------------------

export async function adjustProductStockForShop(
  shopId: string,
  productId: string,
  delta: number
): Promise<{ product: Product; deductedRawMaterials: boolean; revision: string }> {
  if (typeof delta !== 'number' || !Number.isFinite(delta) || delta === 0) {
    throw new ServiceError('Quantity delta must be a non-zero number.', 400, 'INVALID_DELTA');
  }

  const db = await ensureDb();
  const res = await db.execute({
    sql: `SELECT * FROM products WHERE id = ? AND shop_id = ? LIMIT 1`,
    args: [productId, shopId],
  });
  if (res.rows.length === 0) {
    throw new ServiceError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
  }
  const target = rowToProduct(res.rows[0]);
  if (target.stockCount === undefined) {
    throw new ServiceError(
      `"${target.name}" is a Made-to-Order product and does not hold counter stock.`,
      400,
      'NOT_READY_MADE'
    );
  }

  let deductedRawMaterials = false;
  let nextStock = Math.max(0, Number((target.stockCount + delta).toFixed(2)));
  let nextBatch = target.batchBakedAt;

  if (delta > 0 && target.recipe && target.recipe.length > 0) {
    const rawRes = await db.execute({
      sql: `SELECT * FROM raw_materials WHERE shop_id = ?`,
      args: [shopId],
    });
    const shopMaterials = rawRes.rows.map(rowToRawMaterial);
    const cap = calculateProducibleCapacity(target, shopMaterials);
    if (delta > cap.maxUnits) {
      const matName = cap.limitingMaterial?.name || 'raw materials';
      throw new ServiceError(
        `Cannot produce ${delta}× ${target.name} — insufficient ${matName} (max ${cap.maxUnits}).`,
        400,
        'INSUFFICIENT_RAW_MATERIALS'
      );
    }

    const deductions = new Map<string, number>();
    for (const ing of target.recipe) {
      deductions.set(
        ing.materialId,
        (deductions.get(ing.materialId) ?? 0) + ing.quantityPerUnit * delta
      );
    }
    for (const [materialId, used] of deductions.entries()) {
      const mat = shopMaterials.find((m) => m.id === materialId);
      if (!mat) continue;
      const updatedQty = Math.max(0, Number((mat.quantity - used).toFixed(2)));
      await db.execute({
        sql: `UPDATE raw_materials SET quantity = ? WHERE id = ? AND shop_id = ?`,
        args: [updatedQty, materialId, shopId],
      });
    }
    deductedRawMaterials = true;
    nextStock = Number((target.stockCount + delta).toFixed(2));
    nextBatch = 'Today · Fresh Batch';
  }

  await db.execute({
    sql: `UPDATE products SET stock_count = ?, batch_baked_at = ? WHERE id = ? AND shop_id = ?`,
    args: [nextStock, nextBatch ?? null, productId, shopId],
  });

  const revision = await bumpRevision(db);
  await tryServerSideSheetSync(shopId);
  return {
    product: {
      ...target,
      stockCount: nextStock,
      ...(nextBatch ? { batchBakedAt: nextBatch } : {}),
    },
    deductedRawMaterials,
    revision,
  };
}

export async function adjustRawMaterialForShop(
  shopId: string,
  materialId: string,
  delta: number
): Promise<{ material: RawMaterial; revision: string }> {
  if (typeof delta !== 'number' || !Number.isFinite(delta) || delta === 0) {
    throw new ServiceError('Quantity delta must be a non-zero number.', 400, 'INVALID_DELTA');
  }

  const db = await ensureDb();
  const res = await db.execute({
    sql: `SELECT * FROM raw_materials WHERE id = ? AND shop_id = ? LIMIT 1`,
    args: [materialId, shopId],
  });
  if (res.rows.length === 0) {
    throw new ServiceError('Raw material not found.', 404, 'MATERIAL_NOT_FOUND');
  }
  const existing = rowToRawMaterial(res.rows[0]);
  const nextQuantity = Math.max(0, Number((existing.quantity + delta).toFixed(2)));
  const nextRestocked = delta > 0 ? 'Today' : existing.lastRestocked;

  await db.execute({
    sql: `UPDATE raw_materials SET quantity = ?, last_restocked = ? WHERE id = ? AND shop_id = ?`,
    args: [nextQuantity, nextRestocked, materialId, shopId],
  });

  const revision = await bumpRevision(db);
  await tryServerSideSheetSync(shopId);
  return {
    material: {
      ...existing,
      quantity: nextQuantity,
      lastRestocked: nextRestocked,
    },
    revision,
  };
}

export interface AddInventoryInput {
  itemName: string;
  itemType: string;
  category?: string;
  unit: string;
  quantity: number;
  minimumStock?: number;
}

export interface AddInventoryResult {
  action: 'incremented' | 'created';
  itemType: SupportedInventoryType;
  previousQuantity: number;
  addedQuantity: number;
  newQuantity: number;
  unit: string;
  record: RawMaterial | Product;
  deductedRawMaterials?: boolean;
  revision: string;
}

export async function addInventoryForShop(
  shopId: string,
  input: AddInventoryInput
): Promise<AddInventoryResult> {
  const shop = await getShopById(shopId);
  const cleanName = input.itemName?.trim();
  if (!cleanName) {
    throw new ServiceError('item_name is required.', 400, 'INVALID_NAME');
  }
  if (
    typeof input.quantity !== 'number' ||
    !Number.isFinite(input.quantity) ||
    input.quantity <= 0
  ) {
    throw new ServiceError(
      'quantity must be a positive number greater than 0. Negative quantities are not allowed.',
      400,
      'INVALID_QUANTITY'
    );
  }
  if (
    input.minimumStock !== undefined &&
    (typeof input.minimumStock !== 'number' ||
      !Number.isFinite(input.minimumStock) ||
      input.minimumStock < 0)
  ) {
    throw new ServiceError(
      'minimum_stock must be a non-negative number.',
      400,
      'INVALID_MINIMUM_STOCK'
    );
  }

  const itemType = normalizeInventoryType(input.itemType);
  const normalizedUnit = normalizeUnit(input.unit);
  const db = await ensureDb();

  if (itemType === 'RAW_MATERIAL') {
    const rawRes = await db.execute({
      sql: `SELECT * FROM raw_materials WHERE shop_id = ? ORDER BY sort_order ASC`,
      args: [shop.id],
    });
    const materials = rawRes.rows.map(rowToRawMaterial);
    const { match, ambiguous } = findMatchingByName(materials, cleanName);

    if (ambiguous.length > 0) {
      throw new ServiceError(
        `Multiple raw materials in ${shop.name} match "${cleanName}": ${ambiguous
          .map((m) => `${m.name} (${m.quantity} ${m.unit})`)
          .join(', ')}. Please pass the exact item name to avoid updating the wrong item or creating a duplicate.`,
        409,
        'AMBIGUOUS_INVENTORY_ITEM'
      );
    }

    if (match) {
      const existingUnit = normalizeUnit(match.unit);
      if (existingUnit.toLowerCase() !== normalizedUnit.toLowerCase()) {
        throw new ServiceError(
          `Existing inventory item "${match.name}" is tracked in "${match.unit}", not "${input.unit}". Please submit the quantity in "${match.unit}" to update the existing record without creating a duplicate.`,
          409,
          'UNIT_MISMATCH'
        );
      }

      const previousQuantity = match.quantity;
      const adjusted = await adjustRawMaterialForShop(shop.id, match.id, input.quantity);
      return {
        action: 'incremented',
        itemType: 'RAW_MATERIAL',
        previousQuantity,
        addedQuantity: Number(input.quantity.toFixed(2)),
        newQuantity: adjusted.material.quantity,
        unit: adjusted.material.unit,
        record: adjusted.material,
        revision: adjusted.revision,
      };
    }

    const maxSortRes = await db.execute({
      sql: `SELECT COALESCE(MAX(sort_order), -1) AS max_sort FROM raw_materials WHERE shop_id = ?`,
      args: [shop.id],
    });
    const nextSort = Number(maxSortRes.rows[0].max_sort) + 1;
    const newMaterial: RawMaterial = {
      id: `mat-${slugify(cleanName)}-${crypto.randomBytes(2).toString('hex')}`,
      shopId: shop.id,
      name: cleanName,
      category: input.category?.trim() || 'Pantry',
      quantity: Number(input.quantity.toFixed(2)),
      unit: normalizedUnit,
      parLevel: input.minimumStock !== undefined ? Number(input.minimumStock.toFixed(2)) : 0,
      supplier: 'Direct Restock',
      lastRestocked: 'Today',
    };

    await db.execute({
      sql: `INSERT INTO raw_materials
            (id, shop_id, name, category, quantity, unit, par_level, supplier, last_restocked, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        newMaterial.id,
        newMaterial.shopId,
        newMaterial.name,
        newMaterial.category,
        newMaterial.quantity,
        newMaterial.unit,
        newMaterial.parLevel,
        newMaterial.supplier,
        newMaterial.lastRestocked,
        nextSort,
      ],
    });

    const revision = await bumpRevision(db);
    await tryServerSideSheetSync(shop.id);
    return {
      action: 'created',
      itemType: 'RAW_MATERIAL',
      previousQuantity: 0,
      addedQuantity: newMaterial.quantity,
      newQuantity: newMaterial.quantity,
      unit: newMaterial.unit,
      record: newMaterial,
      revision,
    };
  }

  // FINISHED_GOOD -> maps directly to existing Ready-Made products in `products`
  const prodRes = await db.execute({
    sql: `SELECT * FROM products WHERE shop_id = ? AND product_type = 'Ready-Made' ORDER BY sort_order ASC`,
    args: [shop.id],
  });
  const readyMade = prodRes.rows.map(rowToProduct);
  const { match, ambiguous } = findMatchingByName(readyMade, cleanName);

  if (ambiguous.length > 0) {
    throw new ServiceError(
      `Multiple finished goods in ${shop.name} match "${cleanName}": ${ambiguous
        .map((p) => `${p.name} (${p.stockCount ?? 0} on counter, ${p.unitLabel})`)
        .join(', ')}. Please specify the exact product name.`,
      409,
      'AMBIGUOUS_INVENTORY_ITEM'
    );
  }

  if (!match) {
    throw new ServiceError(
      `No existing Ready-Made finished good matching "${cleanName}" was found in ${shop.name}. Because finished goods are part of the product catalogue and require a price, please create it first using create_product.`,
      404,
      'FINISHED_GOOD_NOT_FOUND'
    );
  }

  const labelTokens = tokenizeName(match.unitLabel);
  const queryUnitTokens = tokenizeName(input.unit);
  const unitCompatible =
    GENERIC_COUNT_UNITS.has(normalizedUnit) ||
    match.unitLabel.trim().toLowerCase() === input.unit.trim().toLowerCase() ||
    queryUnitTokens.some((qt) =>
      labelTokens.some(
        (lt) => lt === qt || lt === `${qt}s` || lt === `${qt}es` || qt === `${lt}s`
      )
    ) ||
    (normalizedUnit === 'loaves' && labelTokens.includes('loaf')) ||
    (normalizedUnit === 'boxes' && labelTokens.includes('box')) ||
    (normalizedUnit === 'slabs' && labelTokens.includes('slab'));

  if (!unitCompatible) {
    throw new ServiceError(
      `Finished good "${match.name}" is stocked by "${match.unitLabel}", which does not match unit "${input.unit}".`,
      409,
      'UNIT_MISMATCH'
    );
  }

  const previousQuantity = match.stockCount ?? 0;
  const adjusted = await adjustProductStockForShop(shop.id, match.id, input.quantity);
  return {
    action: 'incremented',
    itemType: 'FINISHED_GOOD',
    previousQuantity,
    addedQuantity: Number(input.quantity.toFixed(2)),
    newQuantity: adjusted.product.stockCount ?? previousQuantity,
    unit: adjusted.product.unitLabel,
    record: adjusted.product,
    deductedRawMaterials: adjusted.deductedRawMaterials,
    revision: adjusted.revision,
  };
}

// ---------------------------------------------------------------------------
// Order retrieval (READ-ONLY — shared with MCP fetch_orders)
// ---------------------------------------------------------------------------

export interface FetchOrdersFilters {
  orderStatus?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
}

export interface FormattedOrderRecord {
  order_id: string;
  order_number: string;
  shop_id: string;
  shop_name: string;
  customer_name: string;
  customer_contact: {
    email: string;
    phone: string;
  };
  order_date: string;
  order_date_label: string;
  items: {
    product_id: string;
    product_name: string;
    product_type: ProductType;
    quantity: number;
    unit_price: number;
    line_total: number;
    custom_note: string | null;
  }[];
  total_amount: number;
  pickup_date: string;
  pickup_time: string;
  payment_status: string;
  order_status: OrderStatus;
  notes: string | null;
}

function parseBoundaryIso(raw: string, bound: 'start' | 'end'): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const suffix = bound === 'start' ? 'T00:00:00.000Z' : 'T23:59:59.999Z';
    const d = new Date(`${trimmed}${suffix}`);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  const iso = parseDateToUtcIso(trimmed, '');
  if (!iso) {
    throw new ServiceError(
      `Invalid ${bound}_date "${raw}". Use ISO format YYYY-MM-DD (e.g. 2026-12-09).`,
      400,
      'INVALID_DATE'
    );
  }
  if (bound === 'end' && iso.endsWith('T00:00:00.000Z') && !trimmed.includes(':')) {
    return iso.replace('T00:00:00.000Z', 'T23:59:59.999Z');
  }
  return iso;
}

export async function fetchOrdersForShop(
  shopId: string,
  filters: FetchOrdersFilters = {}
): Promise<FormattedOrderRecord[]> {
  const db = await ensureDb();
  const clauses: string[] = ['shop_id = ?'];
  const args: (string | number)[] = [shopId];

  if (filters.orderStatus && filters.orderStatus.trim()) {
    const normalizedStatus = normalizeOrderStatus(filters.orderStatus);
    clauses.push('status = ?');
    args.push(normalizedStatus);
  }

  let startIso: string | undefined;
  let endIso: string | undefined;
  if (filters.startDate && filters.startDate.trim()) {
    startIso = parseBoundaryIso(filters.startDate, 'start');
    clauses.push('created_at_iso >= ?');
    args.push(startIso);
  }
  if (filters.endDate && filters.endDate.trim()) {
    endIso = parseBoundaryIso(filters.endDate, 'end');
    clauses.push('created_at_iso <= ?');
    args.push(endIso);
  }
  if (startIso && endIso && startIso > endIso) {
    throw new ServiceError(
      'start_date cannot be later than end_date.',
      400,
      'INVALID_DATE_RANGE'
    );
  }

  let limit = 50;
  if (filters.limit !== undefined) {
    if (!Number.isInteger(filters.limit) || filters.limit < 1 || filters.limit > 100) {
      throw new ServiceError(
        'limit must be an integer between 1 and 100.',
        400,
        'INVALID_LIMIT'
      );
    }
    limit = filters.limit;
  }

  args.push(limit);

  const res = await db.execute({
    sql: `SELECT * FROM orders
          WHERE ${clauses.join(' AND ')}
          ORDER BY created_at_iso DESC, sort_order ASC
          LIMIT ?`,
    args,
  });

  return res.rows.map((row) => {
    const order = rowToOrder(row);
    return {
      order_id: order.id,
      order_number: order.orderNumber,
      shop_id: order.shopId,
      shop_name: order.shopName,
      customer_name: order.customerName,
      customer_contact: {
        email: order.customerEmail,
        phone: order.customerPhone,
      },
      order_date: order.createdAtIso ?? parseDateToUtcIso(order.createdAt),
      order_date_label: order.createdAt,
      items: order.items.map((item) => ({
        product_id: item.productId,
        product_name: item.productName,
        product_type: item.productType,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        line_total: Number((item.unitPrice * item.quantity).toFixed(2)),
        custom_note: item.customNote ?? null,
      })),
      total_amount: order.totalAmount,
      pickup_date: order.pickupDate,
      pickup_time: order.pickupSlot,
      payment_status: order.paymentStatus ?? 'Pay at Pickup',
      order_status: order.status,
      notes: order.notes ?? null,
    };
  });
}

// ---------------------------------------------------------------------------
// Order creation & Admin operational mutations (used by existing UI)
// ---------------------------------------------------------------------------

export interface PlaceOrderDetails {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  pickupDate: string;
  pickupSlot: string;
  notes?: string;
}

export async function placeOrdersForCheckout(
  user: AuthUser,
  details: PlaceOrderDetails,
  items: Pick<CartItem, 'productId' | 'quantity' | 'customNote'>[]
): Promise<{ orders: Order[]; revision: string }> {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ServiceError('No items selected for checkout.', 400, 'EMPTY_ORDER');
  }
  const customerName = details.customerName?.trim();
  const customerPhone = details.customerPhone?.trim();
  const customerEmail = user.email.trim().toLowerCase();
  if (!customerName || !customerPhone) {
    throw new ServiceError(
      'Please fill in your full name and phone number.',
      400,
      'MISSING_FIELDS'
    );
  }

  const db = await ensureDb();
  const resolvedLines: { product: Product; quantity: number; customNote?: string }[] = [];

  for (const item of items) {
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty <= 0 || qty > 500) {
      throw new ServiceError('Invalid item quantity.', 400, 'INVALID_QUANTITY');
    }
    const pRes = await db.execute({
      sql: `SELECT * FROM products WHERE id = ? LIMIT 1`,
      args: [String(item.productId)],
    });
    if (pRes.rows.length === 0) {
      throw new ServiceError('One or more products were not found.', 404, 'PRODUCT_NOT_FOUND');
    }
    const product = rowToProduct(pRes.rows[0]);
    if (!product.isAvailable) {
      throw new ServiceError(
        `"${product.name}" is currently unavailable.`,
        409,
        'PRODUCT_UNAVAILABLE'
      );
    }
    resolvedLines.push({
      product,
      quantity: qty,
      customNote: item.customNote?.trim() || undefined,
    });
  }

  const byShop = new Map<string, typeof resolvedLines>();
  for (const line of resolvedLines) {
    const list = byShop.get(line.product.shopId) ?? [];
    list.push(line);
    byShop.set(line.product.shopId, list);
  }

  const seqRes = await db.execute({
    sql: `SELECT value FROM app_meta WHERE key = 'order_seq' LIMIT 1`,
  });
  let nextSeq = seqRes.rows.length > 0 ? Number(seqRes.rows[0].value) : 1060;

  const minOrdSortRes = await db.execute(
    `SELECT COALESCE(MIN(sort_order), 0) AS min_sort FROM orders`
  );
  let nextOrdSort = Number(minOrdSortRes.rows[0].min_sort) - 1;

  const taskCountRes = await db.execute(
    `SELECT COUNT(*) AS cnt, COALESCE(MIN(sort_order), 0) AS min_sort FROM production_tasks`
  );
  let taskCounter = 206 + Number(taskCountRes.rows[0].cnt);
  let nextTaskSort = Number(taskCountRes.rows[0].min_sort) - 1;

  const now = new Date();
  const nowIso = now.toISOString();
  const createdAtDisplay = formatCurrentDisplayDate(now);
  const createdOrders: Order[] = [];

  for (const [shopId, lines] of byShop.entries()) {
    const shop = await getShopById(shopId);
    const orderNumber = `ML-${nextSeq}`;
    nextSeq += 1;

    const orderItems: OrderItem[] = [];
    for (const line of lines) {
      if (line.product.productType === 'Ready-Made' && line.product.stockCount !== undefined) {
        const nextStock = Math.max(0, line.product.stockCount - line.quantity);
        await db.execute({
          sql: `UPDATE products SET stock_count = ? WHERE id = ?`,
          args: [nextStock, line.product.id],
        });
      } else if (line.product.productType === 'Made-to-Order') {
        const prefix = shopId === 'daily-crumb' ? 'BAKE' : 'PREP';
        const taskId = `task-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        await db.execute({
          sql: `INSERT INTO production_tasks
                (id, task_code, shop_id, product_id, product_name, product_type, quantity,
                 order_number, scheduled_window, status, recipe_breakdown_json, baker_notes, sort_order)
                VALUES (?, ?, ?, ?, ?, 'Made-to-Order', ?, ?, ?, 'Queued', ?, ?, ?)`,
          args: [
            taskId,
            `${prefix}-${taskCounter}`,
            shopId,
            line.product.id,
            line.product.name,
            line.quantity,
            orderNumber,
            `${details.pickupDate} · ${details.pickupSlot}`,
            JSON.stringify(line.product.recipe ?? []),
            line.customNote || 'Standard recipe preparation.',
            nextTaskSort,
          ],
        });
        taskCounter += 1;
        nextTaskSort -= 1;
      }

      orderItems.push({
        productId: line.product.id,
        productName: line.product.name,
        productType: line.product.productType,
        quantity: line.quantity,
        unitPrice: line.product.price,
        ...(line.customNote ? { customNote: line.customNote } : {}),
      });
    }

    const totalAmount = Number(
      orderItems.reduce((sum, oi) => sum + oi.unitPrice * oi.quantity, 0).toFixed(2)
    );

    const order: Order = {
      id: `ord-${Date.now()}-${shopId}-${crypto.randomBytes(2).toString('hex')}`,
      orderNumber,
      shopId,
      shopName: shop.name,
      customerName,
      customerEmail,
      customerPhone,
      items: orderItems,
      totalAmount,
      status: 'Pending',
      paymentStatus: 'Pay at Pickup',
      pickupDate: details.pickupDate,
      pickupSlot: details.pickupSlot,
      createdAt: createdAtDisplay,
      createdAtIso: nowIso,
      ...(details.notes?.trim() ? { notes: details.notes.trim() } : {}),
    };

    await db.execute({
      sql: `INSERT INTO orders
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
        order.paymentStatus ?? 'Pay at Pickup',
        order.pickupDate,
        order.pickupSlot,
        order.createdAt,
        nowIso,
        order.notes ?? null,
        nextOrdSort,
      ],
    });
    nextOrdSort -= 1;
    createdOrders.push(order);
  }

  await db.execute({
    sql: `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('order_seq', ?)`,
    args: [String(nextSeq)],
  });

  const revision = await bumpRevision(db);
  for (const shopId of byShop.keys()) {
    await tryServerSideSheetSync(shopId);
  }
  return { orders: createdOrders, revision };
}

export async function updateOrderStatusForShop(
  shopId: string,
  orderId: string,
  statusInput: string
): Promise<{ order: Order; revision: string }> {
  const status = normalizeOrderStatus(statusInput);
  const db = await ensureDb();
  const res = await db.execute({
    sql: `SELECT * FROM orders WHERE id = ? AND shop_id = ? LIMIT 1`,
    args: [orderId, shopId],
  });
  if (res.rows.length === 0) {
    throw new ServiceError('Order not found.', 404, 'ORDER_NOT_FOUND');
  }
  const existing = rowToOrder(res.rows[0]);
  const nextPaymentStatus =
    status === 'Picked Up' ? 'Paid' : existing.paymentStatus ?? 'Pay at Pickup';

  await db.execute({
    sql: `UPDATE orders SET status = ?, payment_status = ? WHERE id = ? AND shop_id = ?`,
    args: [status, nextPaymentStatus, orderId, shopId],
  });

  const revision = await bumpRevision(db);
  await tryServerSideSheetSync(shopId);
  return {
    order: { ...existing, status, paymentStatus: nextPaymentStatus },
    revision,
  };
}

export async function updateProductionTaskStatusForShop(
  shopId: string,
  taskId: string,
  status: ProductionStatus
): Promise<{ task: ProductionTask; transitionedToCompleted: boolean; revision: string }> {
  if (!ALLOWED_PRODUCTION_STATUSES.includes(status)) {
    throw new ServiceError('Invalid production task status.', 400, 'INVALID_STATUS');
  }
  const db = await ensureDb();
  const res = await db.execute({
    sql: `SELECT * FROM production_tasks WHERE id = ? AND shop_id = ? LIMIT 1`,
    args: [taskId, shopId],
  });
  if (res.rows.length === 0) {
    throw new ServiceError('Production task not found.', 404, 'TASK_NOT_FOUND');
  }
  const task = rowToProductionTask(res.rows[0]);
  const transitioningToDone = status === 'Completed' && task.status !== 'Completed';

  if (transitioningToDone && task.recipeBreakdown.length > 0) {
    for (const ing of task.recipeBreakdown) {
      const matRes = await db.execute({
        sql: `SELECT quantity FROM raw_materials WHERE id = ? AND shop_id = ? LIMIT 1`,
        args: [ing.materialId, shopId],
      });
      if (matRes.rows.length === 0) continue;
      const nextQty = Math.max(
        0,
        Number((Number(matRes.rows[0].quantity) - ing.quantityPerUnit * task.quantity).toFixed(2))
      );
      await db.execute({
        sql: `UPDATE raw_materials SET quantity = ? WHERE id = ? AND shop_id = ?`,
        args: [nextQty, ing.materialId, shopId],
      });
    }

    if (task.productType === 'Ready-Made') {
      const prodRes = await db.execute({
        sql: `SELECT stock_count FROM products WHERE id = ? AND shop_id = ? LIMIT 1`,
        args: [task.productId, shopId],
      });
      if (prodRes.rows.length > 0 && prodRes.rows[0].stock_count !== null) {
        const nextStock = Number(prodRes.rows[0].stock_count) + task.quantity;
        await db.execute({
          sql: `UPDATE products SET stock_count = ?, batch_baked_at = ? WHERE id = ? AND shop_id = ?`,
          args: [nextStock, 'Today · Completed Batch', task.productId, shopId],
        });
      }
    }
  }

  await db.execute({
    sql: `UPDATE production_tasks SET status = ? WHERE id = ? AND shop_id = ?`,
    args: [status, taskId, shopId],
  });

  const revision = await bumpRevision(db);
  return {
    task: { ...task, status },
    transitionedToCompleted: transitioningToDone,
    revision,
  };
}

export async function updateShopSettingsForShop(
  shopId: string,
  patch: Partial<Shop>
): Promise<{ shop: Shop; revision: string }> {
  const db = await ensureDb();
  const existing = await getShopById(shopId);

  const heroImageUrl =
    patch.heroImageUrl !== undefined
      ? sanitizeImageUrl(patch.heroImageUrl) ?? existing.heroImageUrl
      : existing.heroImageUrl;
  const cardImageUrl =
    patch.cardImageUrl !== undefined
      ? sanitizeImageUrl(patch.cardImageUrl, { allowEmblem: true }) ?? existing.cardImageUrl
      : existing.cardImageUrl;

  const updated: Shop = {
    ...existing,
    name: patch.name !== undefined ? patch.name.trim() || existing.name : existing.name,
    tagline: patch.tagline !== undefined ? patch.tagline.trim() : existing.tagline,
    neighborhood:
      patch.neighborhood !== undefined ? patch.neighborhood.trim() : existing.neighborhood,
    address: patch.address !== undefined ? patch.address.trim() : existing.address,
    hours: patch.hours !== undefined ? patch.hours.trim() : existing.hours,
    pickupWindow:
      patch.pickupWindow !== undefined ? patch.pickupWindow.trim() : existing.pickupWindow,
    sameDayCutoff:
      patch.sameDayCutoff !== undefined ? patch.sameDayCutoff.trim() : existing.sameDayCutoff,
    customOrderLeadHours:
      patch.customOrderLeadHours !== undefined && Number.isFinite(Number(patch.customOrderLeadHours))
        ? Math.max(0, Number(patch.customOrderLeadHours))
        : existing.customOrderLeadHours,
    isAcceptingOrders:
      patch.isAcceptingOrders !== undefined
        ? Boolean(patch.isAcceptingOrders)
        : existing.isAcceptingOrders,
    story: patch.story !== undefined ? patch.story.trim() : existing.story,
    accentNote:
      patch.accentNote !== undefined ? patch.accentNote.trim() : existing.accentNote,
    heroImageUrl,
    cardImageUrl,
  };

  await db.execute({
    sql: `UPDATE shops SET name = ?, is_accepting_orders = ?, data_json = ? WHERE id = ?`,
    args: [updated.name, updated.isAcceptingOrders ? 1 : 0, JSON.stringify(updated), shopId],
  });

  const revision = await bumpRevision(db);
  return { shop: updated, revision };
}
