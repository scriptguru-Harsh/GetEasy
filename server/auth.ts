import crypto from 'node:crypto';
import type { Request } from 'express';
import type { AuthUser, UserRole } from '../src/types/marketplace.ts';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32);
const TOKEN_TTL_SECONDS = 60 * 60 * 24; // 24 hours
let cachedPersistentSigningKey: Buffer | null = null;
let signingKeyInitPromise: Promise<Buffer> | null = null;

function getSyncSigningKey(): Buffer {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  return cachedPersistentSigningKey ?? EPHEMERAL_FALLBACK_SECRET;
}

export async function resolvePersistentSigningKey(): Promise<Buffer> {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  if (cachedPersistentSigningKey) {
    return cachedPersistentSigningKey;
  }
  if (!signingKeyInitPromise) {
    signingKeyInitPromise = (async () => {
      try {
        const { ensureDb } = await import('./db.ts');
        const db = await ensureDb();
        const existing = await db.execute({
          sql: `SELECT value FROM app_meta WHERE key = ? LIMIT 1`,
          args: ['session_secret_v1'],
        });
        if (existing.rows.length > 0 && typeof existing.rows[0].value === 'string' && existing.rows[0].value.length >= 32) {
          cachedPersistentSigningKey = crypto
            .createHash('sha256')
            .update(existing.rows[0].value)
            .digest();
          return cachedPersistentSigningKey;
        }
        const generated = crypto.randomBytes(32).toString('hex');
        await db.execute({
          sql: `INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)`,
          args: ['session_secret_v1', generated],
        });
        const reread = await db.execute({
          sql: `SELECT value FROM app_meta WHERE key = ? LIMIT 1`,
          args: ['session_secret_v1'],
        });
        const finalSecret =
          reread.rows.length > 0 && typeof reread.rows[0].value === 'string'
            ? reread.rows[0].value
            : generated;
        cachedPersistentSigningKey = crypto
          .createHash('sha256')
          .update(finalSecret)
          .digest();
        return cachedPersistentSigningKey;
      } catch (err) {
        console.warn('[Auth] Could not load persisted session key, using ephemeral fallback:', err);
        return EPHEMERAL_FALLBACK_SECRET;
      } finally {
        signingKeyInitPromise = null;
      }
    })();
  }
  return signingKeyInitPromise;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expected = Buffer.from(expectedHex, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

interface SessionPayload {
  sub: string;
  name: string;
  email: string;
  role: UserRole;
  shopId?: string;
  exp: number;
}

function signSessionTokenWithKey(user: AuthUser, key: Buffer): string {
  const payload: SessionPayload = {
    sub: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    ...(user.shopId ? { shopId: user.shopId } : {}),
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = crypto
    .createHmac('sha256', key)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifySessionTokenWithKey(token: string, key: Buffer): AuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', key)
    .update(encodedPayload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as SessionPayload;

    if (
      typeof parsed.sub !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.name !== 'string' ||
      (parsed.role !== 'customer' && parsed.role !== 'admin') ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }

    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    return {
      id: parsed.sub,
      name: parsed.name,
      email: parsed.email,
      role: parsed.role,
      ...(typeof parsed.shopId === 'string' && parsed.shopId.trim()
        ? { shopId: parsed.shopId.trim() }
        : {}),
    };
  } catch {
    return null;
  }
}

export function signSessionToken(user: AuthUser): string {
  return signSessionTokenWithKey(user, getSyncSigningKey());
}

export async function signSessionTokenPersistent(user: AuthUser): Promise<string> {
  const key = await resolvePersistentSigningKey();
  return signSessionTokenWithKey(user, key);
}

export function verifySessionToken(token: string): AuthUser | null {
  return verifySessionTokenWithKey(token, getSyncSigningKey());
}

export async function verifySessionTokenPersistent(token: string): Promise<AuthUser | null> {
  const key = await resolvePersistentSigningKey();
  return verifySessionTokenWithKey(token, key);
}

export function extractBearerToken(req: Request): string | null {
  const raw = req.headers.authorization;
  if (typeof raw !== 'string') return null;
  const match = raw.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  return token.length > 0 ? token : null;
}

export function getAuthenticatedUser(req: Request): AuthUser | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getAuthenticatedUserAsync(req: Request): Promise<AuthUser | null> {
  const token = extractBearerToken(req);
  if (!token) return null;
  return verifySessionTokenPersistent(token);
}

export type McpAuthCheckResult =
  | { ok: true }
  | { ok: false; status: 401 | 503; error: string };

export function getConfiguredMcpSecret(): string | null {
  const expected = process.env.MCP_AUTH_TOKEN?.trim();
  return expected && expected.length > 0 ? expected : null;
}

export function deriveMcpHmacKey(purpose: string): Buffer | null {
  const secret = getConfiguredMcpSecret();
  if (!secret) return null;
  return crypto
    .createHash('sha256')
    .update(`marketlane-mcp:${purpose}:${secret}`)
    .digest();
}

export function signMcpTokenPayload(purpose: string, payload: object): string {
  const key = deriveMcpHmacKey(purpose);
  if (!key) {
    throw new Error('MCP_AUTH_TOKEN is not configured.');
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', key).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyMcpTokenPayload<T>(purpose: string, token: string): T | null {
  const key = deriveMcpHmacKey(purpose);
  if (!key) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', key)
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export function verifyRawMcpToken(provided: string): boolean {
  const expected = getConfiguredMcpSecret();
  if (!expected || !provided) return false;
  const expectedDigest = crypto.createHash('sha256').update(expected).digest();
  const providedDigest = crypto.createHash('sha256').update(provided).digest();
  return crypto.timingSafeEqual(expectedDigest, providedDigest);
}

export function verifyMcpOAuthAccessToken(token: string): boolean {
  if (!token.startsWith('mcpat_')) return false;
  const parsed = verifyMcpTokenPayload<{
    typ?: string;
    exp?: number;
  }>('oauth-access', token.slice(6));
  if (!parsed || parsed.typ !== 'access' || typeof parsed.exp !== 'number') {
    return false;
  }
  return parsed.exp > Math.floor(Date.now() / 1000);
}

export function verifyMcpBearerAuth(req: Request): McpAuthCheckResult {
  if (!getConfiguredMcpSecret()) {
    return {
      ok: false,
      status: 503,
      error:
        'MCP endpoint is unavailable because MCP_AUTH_TOKEN is not configured on the server.',
    };
  }

  const provided = extractBearerToken(req);
  if (!provided) {
    return {
      ok: false,
      status: 401,
      error: 'Missing Authorization Bearer token.',
    };
  }

  if (verifyRawMcpToken(provided) || verifyMcpOAuthAccessToken(provided)) {
    return { ok: true };
  }

  return {
    ok: false,
    status: 401,
    error: 'Invalid MCP authentication token.',
  };
}
