import crypto from 'node:crypto';
import type { Order, Product, RawMaterial, Shop } from '../src/types/marketplace.ts';
import { ensureDb, readRevision } from './db.ts';

const REQUIRED_TABS = ['Products', 'Inventory', 'Orders'] as const;
const SPREADSHEET_ID_RE = /^[a-zA-Z0-9_-]{10,128}$/;

export interface GoogleSheetSyncConfig {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  lastSyncedAt: string | null;
  lastSyncedRevision: string | null;
  lastSyncError?: string | null;
  webhookUrl?: string | null;
}

export class GoogleSheetsError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = 'GOOGLE_SHEETS_ERROR') {
    super(message);
    this.name = 'GoogleSheetsError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new GoogleSheetsError(
      'Please enter a Google Sheet URL or Spreadsheet ID.',
      400,
      'INVALID_SPREADSHEET_ID'
    );
  }

  if (SPREADSHEET_ID_RE.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === 'docs.google.com'
    ) {
      const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,128})/);
      if (match) {
        return match[1];
      }
    }
  } catch {
    // Fall through to error
  }

  throw new GoogleSheetsError(
    'Invalid Google Sheet URL or Spreadsheet ID. Paste a valid https://docs.google.com/spreadsheets/d/... link.',
    400,
    'INVALID_SPREADSHEET_ID'
  );
}

export function validateAppsScriptWebhookUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new GoogleSheetsError(
      'Invalid Apps Script Webhook URL.',
      400,
      'INVALID_WEBHOOK_URL'
    );
  }
  const host = parsed.hostname.toLowerCase();
  if (
    parsed.protocol !== 'https:' ||
    (host !== 'script.google.com' && host !== 'script.googleusercontent.com')
  ) {
    throw new GoogleSheetsError(
      'Apps Script Webhook URL must be an https://script.google.com/... URL.',
      400,
      'INVALID_WEBHOOK_URL'
    );
  }
  return parsed.toString();
}

export function normalizeGoogleAccessToken(raw: string | undefined): string {
  if (!raw || typeof raw !== 'string') {
    throw new GoogleSheetsError(
      'Google sign-in is required. Please sign in with Google first.',
      401,
      'GOOGLE_AUTH_REQUIRED'
    );
  }
  const token = raw.replace(/^Bearer\s+/i, '').trim();
  if (!token || token.length < 20 || token.length > 4096 || /\s/.test(token)) {
    throw new GoogleSheetsError(
      'Invalid Google access token. Please sign in with Google again.',
      401,
      'GOOGLE_AUTH_INVALID'
    );
  }
  return token;
}

function configKey(shopId: string): string {
  return `gsheet_config:${shopId}`;
}

export async function getShopSheetConfig(
  shopId: string
): Promise<GoogleSheetSyncConfig | null> {
  const db = await ensureDb();
  const res = await db.execute({
    sql: `SELECT value FROM app_meta WHERE key = ? LIMIT 1`,
    args: [configKey(shopId)],
  });
  if (res.rows.length === 0 || typeof res.rows[0].value !== 'string') {
    return null;
  }
  try {
    const parsed = JSON.parse(res.rows[0].value) as GoogleSheetSyncConfig;
    if (!parsed?.spreadsheetId || !SPREADSHEET_ID_RE.test(parsed.spreadsheetId)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function saveShopSheetConfig(
  shopId: string,
  config: GoogleSheetSyncConfig
): Promise<void> {
  const db = await ensureDb();
  await db.execute({
    sql: `INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)`,
    args: [configKey(shopId), JSON.stringify(config)],
  });
}

export async function clearShopSheetConfig(shopId: string): Promise<void> {
  const db = await ensureDb();
  await db.execute({
    sql: `DELETE FROM app_meta WHERE key = ?`,
    args: [configKey(shopId)],
  });
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export interface SheetTabPayloads {
  shopName: string;
  revision: string;
  productsRows: (string | number)[][];
  inventoryRows: (string | number)[][];
  ordersRows: (string | number)[][];
  counts: {
    products: number;
    inventory: number;
    orders: number;
  };
}

export async function buildSheetPayloadsForShop(
  shopId: string
): Promise<SheetTabPayloads> {
  const db = await ensureDb();
  const [revision, shopRes, prodRes, matRes, ordRes] = await Promise.all([
    readRevision(db),
    db.execute({
      sql: `SELECT name, data_json FROM shops WHERE id = ? LIMIT 1`,
      args: [shopId],
    }),
    db.execute({
      sql: `SELECT * FROM products WHERE shop_id = ? ORDER BY sort_order ASC, created_at DESC`,
      args: [shopId],
    }),
    db.execute({
      sql: `SELECT * FROM raw_materials WHERE shop_id = ? ORDER BY sort_order ASC, name ASC`,
      args: [shopId],
    }),
    db.execute({
      sql: `SELECT * FROM orders WHERE shop_id = ? ORDER BY sort_order ASC, created_at_iso DESC`,
      args: [shopId],
    }),
  ]);

  const shopData =
    shopRes.rows.length > 0
      ? safeParseJson<Partial<Shop>>(shopRes.rows[0].data_json, {})
      : {};
  const shopName =
    (shopRes.rows.length > 0 ? String(shopRes.rows[0].name) : '') ||
    shopData.name ||
    'The Daily Crumb Bakery';

  const productsRows: (string | number)[][] = [
    [
      'Product ID',
      'Name',
      'Category',
      'Type',
      'Price ($)',
      'Unit Label',
      'Stock Count',
      'Low-Stock Par',
      'Lead Time (hrs)',
      'Available',
      'Featured',
      'Batch / Prompt',
      'Recipe Ingredients',
    ],
  ];

  for (const row of prodRes.rows) {
    const recipe = safeParseJson<NonNullable<Product['recipe']>>(
      row.recipe_json,
      []
    );
    const recipeSummary = recipe
      .map((ing) => `${ing.materialName}: ${ing.quantityPerUnit} ${ing.unit}`)
      .join('; ');
    const type = String(row.product_type) as Product['productType'];

    productsRows.push([
      String(row.id),
      String(row.name),
      String(row.category),
      type,
      Number(row.price ?? 0),
      String(row.unit_label ?? ''),
      type === 'Ready-Made' && row.stock_count !== null && row.stock_count !== undefined
        ? Number(row.stock_count)
        : '',
      type === 'Ready-Made' &&
      row.low_stock_threshold !== null &&
      row.low_stock_threshold !== undefined
        ? Number(row.low_stock_threshold)
        : '',
      type === 'Made-to-Order' &&
      row.lead_time_hours !== null &&
      row.lead_time_hours !== undefined
        ? Number(row.lead_time_hours)
        : '',
      Number(row.is_available) === 1 ? 'Yes' : 'Paused',
      Number(row.popular) === 1 ? 'Yes' : 'No',
      String(
        type === 'Ready-Made'
          ? row.batch_baked_at ?? ''
          : row.customizable_prompt ?? ''
      ),
      recipeSummary,
    ]);
  }

  const inventoryRows: (string | number)[][] = [
    [
      'Material ID',
      'Name',
      'Category',
      'Quantity',
      'Unit',
      'Par Level',
      'Status',
      'Supplier',
      'Last Restocked',
    ],
  ];

  for (const row of matRes.rows) {
    const qty = Number(row.quantity ?? 0);
    const par = Number(row.par_level ?? 0);
    inventoryRows.push([
      String(row.id),
      String(row.name),
      String(row.category),
      qty,
      String(row.unit),
      par,
      qty <= par ? 'Reorder Needed' : 'In Par',
      String(row.supplier ?? ''),
      String(row.last_restocked ?? ''),
    ]);
  }

  const ordersRows: (string | number)[][] = [
    [
      'Order Number',
      'Status',
      'Payment Status',
      'Customer Name',
      'Customer Email',
      'Customer Phone',
      'Items',
      'Total ($)',
      'Pickup Date',
      'Pickup Slot',
      'Created At',
      'Notes',
    ],
  ];

  for (const row of ordRes.rows) {
    const items = safeParseJson<Order['items']>(row.items_json, []);
    const itemsSummary = items
      .map(
        (i) =>
          `${i.quantity}x ${i.productName}${i.customNote ? ` (${i.customNote})` : ''}`
      )
      .join('; ');
    ordersRows.push([
      String(row.order_number),
      String(row.status),
      String(row.payment_status ?? 'Pay at Pickup'),
      String(row.customer_name),
      String(row.customer_email),
      String(row.customer_phone),
      itemsSummary,
      Number(row.total_amount ?? 0),
      String(row.pickup_date),
      String(row.pickup_slot),
      String(row.created_at),
      String(row.notes ?? ''),
    ]);
  }

  return {
    shopName,
    revision,
    productsRows,
    inventoryRows,
    ordersRows,
    counts: {
      products: prodRes.rows.length,
      inventory: matRes.rows.length,
      orders: ordRes.rows.length,
    },
  };
}

async function googleApiJson<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  });

  let data: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: { message: text.slice(0, 240) } };
    }
  }

  if (!res.ok) {
    const errObj = data as { error?: { message?: string; status?: string } } | null;
    const msg =
      errObj?.error?.message || `Google API request failed (${res.status}).`;
    if (res.status === 401) {
      throw new GoogleSheetsError(
        'Your Google sign-in token expired. Please click Sign in with Google again.',
        401,
        'GOOGLE_TOKEN_EXPIRED'
      );
    }
    if (res.status === 403) {
      throw new GoogleSheetsError(
        `Google permission denied: ${msg}`,
        403,
        'GOOGLE_FORBIDDEN'
      );
    }
    if (res.status === 404) {
      throw new GoogleSheetsError(
        'Google Sheet was not found or is not accessible by this account.',
        404,
        'GOOGLE_NOT_FOUND'
      );
    }
    throw new GoogleSheetsError(msg, res.status >= 400 ? res.status : 502);
  }

  return data as T;
}

export interface DriveSpreadsheetItem {
  id: string;
  name: string;
  webViewLink: string;
  modifiedTime?: string;
}

export async function listUserSpreadsheets(
  accessToken: string
): Promise<DriveSpreadsheetItem[]> {
  const q = "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false";
  const fields = 'files(id,name,webViewLink,modifiedTime)';
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    q
  )}&orderBy=modifiedTime%20desc&pageSize=25&fields=${encodeURIComponent(fields)}`;

  const data = await googleApiJson<{ files?: DriveSpreadsheetItem[] }>(
    url,
    accessToken
  );
  return (data.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    webViewLink:
      f.webViewLink || `https://docs.google.com/spreadsheets/d/${f.id}/edit`,
    modifiedTime: f.modifiedTime,
  }));
}

interface SpreadsheetMetadata {
  spreadsheetId: string;
  spreadsheetUrl?: string;
  properties?: { title?: string };
  sheets?: { properties?: { sheetId?: number; title?: string } }[];
}

function escapeA1SheetName(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

export async function syncShopToSpreadsheet(
  shopId: string,
  spreadsheetIdInput: string,
  accessToken: string
): Promise<GoogleSheetSyncConfig> {
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdInput);
  const existingConfig = await getShopSheetConfig(shopId);

  const meta = await googleApiJson<SpreadsheetMetadata>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`,
    accessToken
  );

  const existingTabs = new Map<string, number>();
  for (const s of meta.sheets ?? []) {
    if (s.properties?.title && typeof s.properties.sheetId === 'number') {
      existingTabs.set(s.properties.title, s.properties.sheetId);
    }
  }

  const missingTabs = REQUIRED_TABS.filter((tab) => !existingTabs.has(tab));
  if (missingTabs.length > 0) {
    const batchAdd = await googleApiJson<{
      replies?: { addSheet?: { properties?: { sheetId?: number; title?: string } } }[];
    }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: missingTabs.map((title) => ({
            addSheet: {
              properties: {
                title,
                gridProperties: { frozenRowCount: 1 },
              },
            },
          })),
        }),
      }
    );

    for (const reply of batchAdd.replies ?? []) {
      const props = reply.addSheet?.properties;
      if (props?.title && typeof props.sheetId === 'number') {
        existingTabs.set(props.title, props.sheetId);
      }
    }
  }

  const payloads = await buildSheetPayloadsForShop(shopId);

  // Clear existing ranges first so deleted rows never linger
  await googleApiJson(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: REQUIRED_TABS.map((t) => `${escapeA1SheetName(t)}!A1:Z`),
      }),
    }
  );

  await googleApiJson(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: `${escapeA1SheetName('Products')}!A1`,
            values: payloads.productsRows,
          },
          {
            range: `${escapeA1SheetName('Inventory')}!A1`,
            values: payloads.inventoryRows,
          },
          {
            range: `${escapeA1SheetName('Orders')}!A1`,
            values: payloads.ordersRows,
          },
        ],
      }),
    }
  );

  // Style header rows nicely (best-effort; do not fail sync if formatting call errors)
  try {
    const formatRequests = REQUIRED_TABS.map((tab) => {
      const sheetId = existingTabs.get(tab);
      if (sheetId === undefined) return null;
      return [
        {
          updateSheetProperties: {
            properties: {
              sheetId,
              gridProperties: { frozenRowCount: 1 },
            },
            fields: 'gridProperties.frozenRowCount',
          },
        },
        {
          repeatCell: {
            range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
            cell: {
              userEnteredFormat: {
                backgroundColor: { red: 0.345, green: 0.29, blue: 0.718 },
                textFormat: {
                  foregroundColor: { red: 1, green: 1, blue: 1 },
                  bold: true,
                },
              },
            },
            fields: 'userEnteredFormat(backgroundColor,textFormat)',
          },
        },
      ];
    })
      .flat()
      .filter(Boolean);

    if (formatRequests.length > 0) {
      await googleApiJson(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}:batchUpdate`,
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify({ requests: formatRequests }),
        }
      );
    }
  } catch {
    // Non-fatal styling error
  }

  const nextConfig: GoogleSheetSyncConfig = {
    spreadsheetId: meta.spreadsheetId || spreadsheetId,
    spreadsheetUrl:
      meta.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    title: meta.properties?.title || `${payloads.shopName} · Live Sync`,
    lastSyncedAt: new Date().toISOString(),
    lastSyncedRevision: payloads.revision,
    lastSyncError: null,
    webhookUrl: existingConfig?.webhookUrl ?? null,
  };

  await saveShopSheetConfig(shopId, nextConfig);
  return nextConfig;
}

export async function createAndPopulateBakerySheet(
  shopId: string,
  accessToken: string,
  customTitle?: string
): Promise<GoogleSheetSyncConfig> {
  const payloads = await buildSheetPayloadsForShop(shopId);
  const title =
    customTitle?.trim().slice(0, 120) ||
    `Geteasily · ${payloads.shopName} Live Sync`;

  const created = await googleApiJson<SpreadsheetMetadata>(
    'https://sheets.googleapis.com/v4/spreadsheets',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        properties: { title },
        sheets: REQUIRED_TABS.map((tabTitle) => ({
          properties: {
            title: tabTitle,
            gridProperties: { frozenRowCount: 1 },
          },
        })),
      }),
    }
  );

  return syncShopToSpreadsheet(shopId, created.spreadsheetId, accessToken);
}

export async function readSheetPreview(
  shopId: string,
  accessToken: string
): Promise<{
  title: string;
  spreadsheetUrl: string;
  tabs: { name: string; rows: string[][] }[];
}> {
  const config = await getShopSheetConfig(shopId);
  if (!config) {
    throw new GoogleSheetsError(
      'No Google Sheet is linked for this shop yet.',
      404,
      'SHEET_NOT_LINKED'
    );
  }

  const meta = await googleApiJson<SpreadsheetMetadata>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      config.spreadsheetId
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`,
    accessToken
  );

  const availableTitles = (meta.sheets ?? [])
    .map((s) => s.properties?.title)
    .filter((t): t is string => Boolean(t));

  const targetTabs = REQUIRED_TABS.filter((t) => availableTitles.includes(t));
  const tabsToQuery = targetTabs.length > 0 ? targetTabs : availableTitles.slice(0, 3);

  if (tabsToQuery.length === 0) {
    return {
      title: meta.properties?.title || config.title,
      spreadsheetUrl: meta.spreadsheetUrl || config.spreadsheetUrl,
      tabs: [],
    };
  }

  const rangeParams = tabsToQuery
    .map((t) => `ranges=${encodeURIComponent(`${escapeA1SheetName(t)}!A1:M15`)}`)
    .join('&');

  const batchValues = await googleApiJson<{
    valueRanges?: { range?: string; values?: string[][] }[];
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      config.spreadsheetId
    )}/values:batchGet?${rangeParams}`,
    accessToken
  );

  const tabs = tabsToQuery.map((name, idx) => ({
    name,
    rows: batchValues.valueRanges?.[idx]?.values ?? [],
  }));

  return {
    title: meta.properties?.title || config.title,
    spreadsheetUrl: meta.spreadsheetUrl || config.spreadsheetUrl,
    tabs,
  };
}

// ---------------------------------------------------------------------------
// Optional unattended server-side sync (Service Account OR Apps Script Webhook)
// Enables closed-browser MCP / Scheduled Task updates to sync automatically
// ---------------------------------------------------------------------------

let cachedServiceAccountToken: { token: string; expiresAtMs: number } | null =
  null;

async function getServiceAccountAccessToken(): Promise<string | null> {
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (!rawJson) return null;

  if (
    cachedServiceAccountToken &&
    cachedServiceAccountToken.expiresAtMs > Date.now() + 60_000
  ) {
    return cachedServiceAccountToken.token;
  }

  let creds: { client_email?: string; private_key?: string };
  try {
    creds = JSON.parse(rawJson) as {
      client_email?: string;
      private_key?: string;
    };
  } catch {
    return null;
  }

  if (!creds.client_email || !creds.private_key) return null;

  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(
    JSON.stringify({ alg: 'RS256', typ: 'JWT' }),
    'utf8'
  ).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: creds.client_email,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
    'utf8'
  ).toString('base64url');

  const signingInput = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(creds.private_key, 'base64url');
  const assertion = `${signingInput}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error(`Service account token exchange failed (${tokenRes.status})`);
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!tokenData.access_token) return null;

  cachedServiceAccountToken = {
    token: tokenData.access_token,
    expiresAtMs: Date.now() + (tokenData.expires_in ?? 3600) * 1000,
  };
  return tokenData.access_token;
}

export async function tryServerSideSheetSync(shopId: string): Promise<void> {
  const config = await getShopSheetConfig(shopId);
  if (!config?.spreadsheetId) return;

  try {
    const saToken = await getServiceAccountAccessToken();
    if (saToken) {
      await syncShopToSpreadsheet(shopId, config.spreadsheetId, saToken);
      return;
    }

    const rawWebhook =
      config.webhookUrl?.trim() || process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim();
    if (!rawWebhook) return;

    const webhookUrl = validateAppsScriptWebhookUrl(rawWebhook);
    const payloads = await buildSheetPayloadsForShop(shopId);
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        spreadsheetId: config.spreadsheetId,
        shopId,
        shopName: payloads.shopName,
        revision: payloads.revision,
        tabs: {
          Products: payloads.productsRows,
          Inventory: payloads.inventoryRows,
          Orders: payloads.ordersRows,
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Webhook responded with HTTP ${res.status}`);
    }

    await saveShopSheetConfig(shopId, {
      ...config,
      lastSyncedAt: new Date().toISOString(),
      lastSyncedRevision: payloads.revision,
      lastSyncError: null,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Background sync failed';
    console.warn('[GoogleSheets] Unattended server-side sync failed:', msg);
    await saveShopSheetConfig(shopId, {
      ...config,
      lastSyncError: msg,
    });
  }
}

export function hasServerSideSyncCapability(config: GoogleSheetSyncConfig | null): {
  serviceAccountConfigured: boolean;
  webhookConfigured: boolean;
} {
  return {
    serviceAccountConfigured: Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim()),
    webhookConfigured: Boolean(
      config?.webhookUrl?.trim() || process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim()
    ),
  };
}
