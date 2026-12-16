import crypto from 'node:crypto';
import express, { type Express, type Request, type Response } from 'express';
import {
  getConfiguredMcpSecret,
  signMcpTokenPayload,
  verifyMcpTokenPayload,
  verifyRawMcpToken,
} from './auth.ts';
import { ensureDb } from './db.ts';

const ALLOWED_HTTPS_REDIRECT_HOSTS = new Set([
  'chatgpt.com',
  'chat.openai.com',
  'platform.openai.com',
  'claude.ai',
]);

const CODE_TTL_SECONDS = 60 * 5; // 5 minutes
const CSRF_TTL_SECONDS = 60 * 10; // 10 minutes
const ACCESS_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days (supports scheduled tasks)
const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 180; // 180 days
const DEFAULT_SCOPE = 'mcp:tools';

interface RegisteredClientPayload {
  n: string;
  r: string[];
  iat: number;
}

interface AuthCodePayload {
  jti: string;
  cid: string;
  uri: string;
  ch: string;
  sc: string;
  exp: number;
}

interface CsrfPayload {
  cid: string;
  uri: string;
  ch: string;
  sc: string;
  st: string;
  exp: number;
}

interface RefreshTokenPayload {
  typ: 'refresh';
  cid: string;
  sc: string;
  exp: number;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getPublicOrigin(req: Request): string {
  const rawHost =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : undefined) ||
    (typeof req.headers.host === 'string' ? req.headers.host.trim() : '');

  const rawProto =
    typeof req.headers['x-forwarded-proto'] === 'string'
      ? req.headers['x-forwarded-proto'].split(',')[0].trim().toLowerCase()
      : req.protocol;
  const proto = rawProto === 'http' ? 'http' : 'https';

  if (rawHost && /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(rawHost)) {
    return `${proto}://${rawHost}`;
  }

  const configuredAppUrl = process.env.APP_URL?.trim();
  if (configuredAppUrl) {
    try {
      const parsed = new URL(configuredAppUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall through below
    }
  }

  return 'http://localhost:3000';
}

export function buildMcpWwwAuthenticateHeader(req: Request): string {
  const origin = getPublicOrigin(req);
  return `Bearer realm="marketlane-mcp", resource_metadata="${origin}/.well-known/oauth-protected-resource", scope="${DEFAULT_SCOPE}"`;
}

export function isAllowedRedirectUri(raw: string): boolean {
  if (!raw || raw.length > 2048) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.hash) return false;
    if (parsed.protocol === 'https:') {
      return ALLOWED_HTTPS_REDIRECT_HOSTS.has(parsed.hostname.toLowerCase());
    }
    if (parsed.protocol === 'http:') {
      const host = parsed.hostname.toLowerCase();
      return host === 'localhost' || host === '127.0.0.1';
    }
    return false;
  } catch {
    return false;
  }
}

function isValidCodeChallenge(value: string): boolean {
  return /^[A-Za-z0-9_-]{43,128}$/.test(value);
}

function verifyPkceS256(verifier: string, expectedChallenge: string): boolean {
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  const computed = crypto
    .createHash('sha256')
    .update(verifier, 'ascii')
    .digest('base64url');
  const a = Buffer.from(computed, 'utf8');
  const b = Buffer.from(expectedChallenge, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function resolveClientForRedirect(
  clientId: string,
  redirectUri: string
): { ok: true; clientName: string } | { ok: false; error: string } {
  if (!clientId || clientId.length > 2048) {
    return { ok: false, error: 'Missing or invalid client_id.' };
  }
  if (!isAllowedRedirectUri(redirectUri)) {
    return {
      ok: false,
      error:
        'Redirect URI is not an allowed MCP client callback URL.',
    };
  }

  if (clientId.startsWith('mcpc_')) {
    const registered = verifyMcpTokenPayload<RegisteredClientPayload>(
      'oauth-client',
      clientId.slice(5)
    );
    if (!registered || !Array.isArray(registered.r)) {
      return { ok: false, error: 'Invalid or expired registered client_id.' };
    }
    if (!registered.r.includes(redirectUri)) {
      return {
        ok: false,
        error: 'redirect_uri does not match the registered client.',
      };
    }
    return { ok: true, clientName: registered.n || 'MCP Client' };
  }

  // Supports ChatGPT User-Defined OAuth Client with allowlisted callback URI + PKCE
  return { ok: true, clientName: 'Connected AI Client' };
}

function renderAuthorizeHtml(params: {
  clientName: string;
  redirectHost: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scope: string;
  state: string;
  csrfToken: string;
  error?: string;
}): string {
  const errorBlock = params.error
    ? `<div role="alert" class="error">${escapeHtml(params.error)}</div>`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Authorize MCP Access · The Daily Crumb Bakery</title>
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: #f8f8fb;
        color: #171625;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      .card {
        width: 100%;
        max-width: 420px;
        background: #ffffff;
        border: 1px solid #e2e3ee;
        border-radius: 16px;
        padding: 28px;
        box-shadow: 0 10px 30px rgba(23, 22, 37, 0.06);
      }
      .eyebrow {
        font-size: 12px;
        font-weight: 600;
        color: #584ab7;
        margin: 0 0 6px;
      }
      h1 {
        font-size: 20px;
        line-height: 1.25;
        margin: 0 0 8px;
      }
      .subtitle {
        font-size: 13px;
        line-height: 1.5;
        color: #57566b;
        margin: 0 0 18px;
      }
      .scopes {
        background: #f8f8fb;
        border: 1px solid #e5e6f0;
        border-radius: 10px;
        padding: 12px 14px;
        margin: 0 0 18px;
        font-size: 12px;
        color: #3d3c4e;
      }
      .scopes strong { display: block; margin-bottom: 6px; color: #171625; }
      .scopes ul { margin: 0; padding-left: 18px; }
      .scopes li { margin: 3px 0; }
      .error {
        background: #fdf4f4;
        border: 1px solid #f0c6c6;
        color: #991b1b;
        border-radius: 8px;
        padding: 10px 12px;
        font-size: 12px;
        margin: 0 0 14px;
      }
      label {
        display: block;
        font-size: 12px;
        font-weight: 600;
        color: #3d3c4e;
        margin-bottom: 6px;
      }
      input[type="password"] {
        width: 100%;
        padding: 10px 12px;
        font-size: 14px;
        border: 1px solid #d4d5e2;
        border-radius: 8px;
        margin-bottom: 16px;
      }
      input[type="password"]:focus {
        outline: none;
        border-color: #584ab7;
      }
      .actions {
        display: flex;
        gap: 10px;
        justify-content: flex-end;
      }
      button {
        padding: 10px 16px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        border: 1px solid transparent;
      }
      .btn-cancel {
        background: #ffffff;
        color: #444358;
        border-color: #d4d5e2;
      }
      .btn-approve {
        background: #584ab7;
        color: #ffffff;
        flex: 1;
      }
      .btn-approve:hover { background: #473a9e; }
    </style>
  </head>
  <body>
    <main class="card">
      <p class="eyebrow">The Daily Crumb Bakery · MCP</p>
      <h1>Approve access for ${escapeHtml(params.clientName)}</h1>
      <p class="subtitle">
        <strong>${escapeHtml(params.redirectHost)}</strong> is requesting access to your bakery MCP tools.
        Enter your server <code>MCP_AUTH_TOKEN</code> once to connect.
      </p>
      <div class="scopes">
        <strong>Allowed bakery operations</strong>
        <ul>
          <li>Create products in The Daily Crumb Bakery catalogue</li>
          <li>Add or increase bakery inventory stock</li>
          <li>Read bakery orders (read-only)</li>
        </ul>
      </div>
      ${errorBlock}
      <form method="POST" action="/api/oauth/authorize" autocomplete="off">
        <input type="hidden" name="client_id" value="${escapeHtml(params.clientId)}" />
        <input type="hidden" name="redirect_uri" value="${escapeHtml(params.redirectUri)}" />
        <input type="hidden" name="code_challenge" value="${escapeHtml(params.codeChallenge)}" />
        <input type="hidden" name="scope" value="${escapeHtml(params.scope)}" />
        <input type="hidden" name="state" value="${escapeHtml(params.state)}" />
        <input type="hidden" name="csrf_token" value="${escapeHtml(params.csrfToken)}" />
        <label for="mcp-token">MCP Auth Token</label>
        <input id="mcp-token" name="mcp_token" type="password" placeholder="Paste your MCP_AUTH_TOKEN" required autofocus />
        <div class="actions">
          <button type="submit" name="decision" value="deny" formnovalidate class="btn-cancel">Cancel</button>
          <button type="submit" name="decision" value="approve" class="btn-approve">Approve &amp; Connect</button>
        </div>
      </form>
    </main>
  </body>
</html>`;
}

function setAuthorizePageHeaders(res: Response) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://chatgpt.com https://chat.openai.com https://platform.openai.com https://claude.ai http://localhost:* http://127.0.0.1:*; frame-ancestors 'none'"
  );
}

function issueTokenPair(clientId: string, scope: string) {
  const now = Math.floor(Date.now() / 1000);
  const accessToken =
    'mcpat_' +
    signMcpTokenPayload('oauth-access', {
      typ: 'access',
      cid: clientId,
      sc: scope,
      exp: now + ACCESS_TOKEN_TTL_SECONDS,
    });
  const refreshToken =
    'mcprt_' +
    signMcpTokenPayload('oauth-refresh', {
      typ: 'refresh',
      cid: clientId,
      sc: scope,
      exp: now + REFRESH_TOKEN_TTL_SECONDS,
    } satisfies RefreshTokenPayload);

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: 'Bearer',
    expires_in: ACCESS_TOKEN_TTL_SECONDS,
    scope,
  };
}

async function consumeAuthCodeJti(jti: string, exp: number): Promise<boolean> {
  const db = await ensureDb();
  const now = Math.floor(Date.now() / 1000);
  const key = `oauth_jti:${jti}`;
  const insertRes = await db.execute({
    sql: `INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)`,
    args: [key, String(exp)],
  });
  // Opportunistically clean up expired one-time code markers
  await db.execute({
    sql: `DELETE FROM app_meta WHERE key LIKE 'oauth_jti:%' AND CAST(value AS INTEGER) < ?`,
    args: [now],
  });
  return insertRes.rowsAffected === 1;
}

export function mountMcpOAuthRoutes(app: Express): void {
  const oauthJson = express.json({ limit: '32kb' });
  const oauthForm = express.urlencoded({ extended: false, limit: '32kb' });

  const applyPublicOAuthCors = (
    req: Request,
    res: Response,
    methods: string
  ): boolean => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', methods);
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, Accept, Mcp-Protocol-Version'
    );
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return true;
    }
    return false;
  };

  app.use('/.well-known', (req: Request, res: Response, next) => {
    if (applyPublicOAuthCors(req, res, 'GET, OPTIONS')) return;
    next();
  });
  app.use('/api/oauth/register', (req: Request, res: Response, next) => {
    if (applyPublicOAuthCors(req, res, 'POST, OPTIONS')) return;
    next();
  });
  app.use('/api/oauth/token', (req: Request, res: Response, next) => {
    if (applyPublicOAuthCors(req, res, 'POST, OPTIONS')) return;
    next();
  });

  const sendProtectedResourceMetadata = (req: Request, res: Response) => {
    const origin = getPublicOrigin(req);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      resource: `${origin}/api/mcp`,
      authorization_servers: [origin],
      bearer_methods_supported: ['header'],
      scopes_supported: [DEFAULT_SCOPE],
    });
  };

  const sendAuthServerMetadata = (req: Request, res: Response) => {
    const origin = getPublicOrigin(req);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      issuer: origin,
      authorization_endpoint: `${origin}/api/oauth/authorize`,
      token_endpoint: `${origin}/api/oauth/token`,
      registration_endpoint: `${origin}/api/oauth/register`,
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: [
        'none',
        'client_secret_post',
        'client_secret_basic',
      ],
      scopes_supported: [DEFAULT_SCOPE],
    });
  };

  // RFC 9728 Protected Resource Metadata
  app.get('/.well-known/oauth-protected-resource', sendProtectedResourceMetadata);
  app.get('/.well-known/oauth-protected-resource/api/mcp', sendProtectedResourceMetadata);

  // RFC 8414 Authorization Server Metadata (and OpenID discovery fallback)
  app.get('/.well-known/oauth-authorization-server', sendAuthServerMetadata);
  app.get('/.well-known/oauth-authorization-server/api/mcp', sendAuthServerMetadata);
  app.get('/.well-known/openid-configuration', sendAuthServerMetadata);

  // RFC 7591 Stateless Dynamic Client Registration (DCR)
  app.post('/api/oauth/register', oauthJson, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!getConfiguredMcpSecret()) {
      res.status(503).json({
        error: 'server_error',
        error_description: 'MCP_AUTH_TOKEN is not configured on the server.',
      });
      return;
    }

    const rawUris = req.body?.redirect_uris;
    if (!Array.isArray(rawUris) || rawUris.length === 0 || rawUris.length > 5) {
      res.status(400).json({
        error: 'invalid_redirect_uri',
        error_description: 'redirect_uris must be a non-empty array (max 5 entries).',
      });
      return;
    }

    const redirectUris: string[] = [];
    for (const item of rawUris) {
      if (typeof item !== 'string' || !isAllowedRedirectUri(item)) {
        res.status(400).json({
          error: 'invalid_redirect_uri',
          error_description: `Disallowed redirect_uri: ${String(item)}`,
        });
        return;
      }
      redirectUris.push(item);
    }

    const clientName =
      typeof req.body?.client_name === 'string' && req.body.client_name.trim()
        ? req.body.client_name.trim().slice(0, 80)
        : 'MCP Client';

    const iat = Math.floor(Date.now() / 1000);
    const clientId =
      'mcpc_' +
      signMcpTokenPayload('oauth-client', {
        n: clientName,
        r: redirectUris,
        iat,
      } satisfies RegisteredClientPayload);

    res.status(201).json({
      client_id: clientId,
      client_id_issued_at: iat,
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    });
  });

  // OAuth 2.1 Authorization Endpoint (GET displays approval screen)
  app.get('/api/oauth/authorize', (req: Request, res: Response) => {
    if (!getConfiguredMcpSecret()) {
      res.status(503).send('MCP_AUTH_TOKEN is not configured on the server.');
      return;
    }

    const responseType = typeof req.query.response_type === 'string' ? req.query.response_type : '';
    const clientId = typeof req.query.client_id === 'string' ? req.query.client_id : '';
    const redirectUri = typeof req.query.redirect_uri === 'string' ? req.query.redirect_uri : '';
    const codeChallenge = typeof req.query.code_challenge === 'string' ? req.query.code_challenge : '';
    const codeChallengeMethod =
      typeof req.query.code_challenge_method === 'string' ? req.query.code_challenge_method : '';
    const scope =
      typeof req.query.scope === 'string' && req.query.scope.trim()
        ? req.query.scope.trim().slice(0, 120)
        : DEFAULT_SCOPE;
    const state = typeof req.query.state === 'string' ? req.query.state.slice(0, 512) : '';

    const clientCheck = resolveClientForRedirect(clientId, redirectUri);
    if (!clientCheck.ok) {
      res.status(400).send(clientCheck.error);
      return;
    }
    if (responseType !== 'code') {
      const target = new URL(redirectUri);
      target.searchParams.set('error', 'unsupported_response_type');
      if (state) target.searchParams.set('state', state);
      res.redirect(302, target.toString());
      return;
    }
    if (codeChallengeMethod !== 'S256' || !isValidCodeChallenge(codeChallenge)) {
      const target = new URL(redirectUri);
      target.searchParams.set('error', 'invalid_request');
      target.searchParams.set('error_description', 'PKCE S256 code_challenge is required.');
      if (state) target.searchParams.set('state', state);
      res.redirect(302, target.toString());
      return;
    }

    const csrfToken = signMcpTokenPayload('oauth-csrf', {
      cid: clientId,
      uri: redirectUri,
      ch: codeChallenge,
      sc: scope,
      st: state,
      exp: Math.floor(Date.now() / 1000) + CSRF_TTL_SECONDS,
    } satisfies CsrfPayload);

    setAuthorizePageHeaders(res);
    res.send(
      renderAuthorizeHtml({
        clientName: clientCheck.clientName,
        redirectHost: new URL(redirectUri).hostname,
        clientId,
        redirectUri,
        codeChallenge,
        scope,
        state,
        csrfToken,
      })
    );
  });

  // OAuth 2.1 Authorization Endpoint (POST verifies MCP_AUTH_TOKEN and issues code)
  app.post('/api/oauth/authorize', oauthForm, (req: Request, res: Response) => {
    if (!getConfiguredMcpSecret()) {
      res.status(503).send('MCP_AUTH_TOKEN is not configured on the server.');
      return;
    }

    const clientId = typeof req.body?.client_id === 'string' ? req.body.client_id : '';
    const redirectUri = typeof req.body?.redirect_uri === 'string' ? req.body.redirect_uri : '';
    const codeChallenge = typeof req.body?.code_challenge === 'string' ? req.body.code_challenge : '';
    const scope =
      typeof req.body?.scope === 'string' && req.body.scope.trim()
        ? req.body.scope.trim().slice(0, 120)
        : DEFAULT_SCOPE;
    const state = typeof req.body?.state === 'string' ? req.body.state.slice(0, 512) : '';
    const csrfToken = typeof req.body?.csrf_token === 'string' ? req.body.csrf_token : '';
    const decision = typeof req.body?.decision === 'string' ? req.body.decision : '';
    const submittedToken = typeof req.body?.mcp_token === 'string' ? req.body.mcp_token.trim() : '';

    const clientCheck = resolveClientForRedirect(clientId, redirectUri);
    if (!clientCheck.ok) {
      res.status(400).send(clientCheck.error);
      return;
    }

    const csrf = verifyMcpTokenPayload<CsrfPayload>('oauth-csrf', csrfToken);
    const now = Math.floor(Date.now() / 1000);
    if (
      !csrf ||
      csrf.exp <= now ||
      csrf.cid !== clientId ||
      csrf.uri !== redirectUri ||
      csrf.ch !== codeChallenge ||
      csrf.sc !== scope ||
      csrf.st !== state
    ) {
      res.status(400).send('Authorization session expired. Please restart connection from your AI client.');
      return;
    }

    const target = new URL(redirectUri);
    if (decision === 'deny') {
      target.searchParams.set('error', 'access_denied');
      if (state) target.searchParams.set('state', state);
      res.redirect(302, target.toString());
      return;
    }

    if (!verifyRawMcpToken(submittedToken)) {
      const freshCsrf = signMcpTokenPayload('oauth-csrf', {
        cid: clientId,
        uri: redirectUri,
        ch: codeChallenge,
        sc: scope,
        st: state,
        exp: now + CSRF_TTL_SECONDS,
      } satisfies CsrfPayload);

      setAuthorizePageHeaders(res);
      res.status(401).send(
        renderAuthorizeHtml({
          clientName: clientCheck.clientName,
          redirectHost: target.hostname,
          clientId,
          redirectUri,
          codeChallenge,
          scope,
          state,
          csrfToken: freshCsrf,
          error: 'Incorrect MCP_AUTH_TOKEN. Please double-check and try again.',
        })
      );
      return;
    }

    const code =
      'mcpcode_' +
      signMcpTokenPayload('oauth-code', {
        jti: crypto.randomBytes(16).toString('hex'),
        cid: clientId,
        uri: redirectUri,
        ch: codeChallenge,
        sc: scope,
        exp: now + CODE_TTL_SECONDS,
      } satisfies AuthCodePayload);

    target.searchParams.set('code', code);
    if (state) target.searchParams.set('state', state);
    res.redirect(302, target.toString());
  });

  // OAuth 2.1 Token Endpoint (supports authorization_code with PKCE S256 & refresh_token)
  app.post('/api/oauth/token', oauthForm, oauthJson, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');

    if (!getConfiguredMcpSecret()) {
      res.status(503).json({
        error: 'server_error',
        error_description: 'MCP_AUTH_TOKEN is not configured on the server.',
      });
      return;
    }

    const grantType = typeof req.body?.grant_type === 'string' ? req.body.grant_type : '';
    let clientId = typeof req.body?.client_id === 'string' ? req.body.client_id : '';
    if (!clientId && typeof req.headers.authorization === 'string') {
      const basicMatch = req.headers.authorization.match(/^Basic\s+(.+)$/i);
      if (basicMatch) {
        try {
          const decoded = Buffer.from(basicMatch[1].trim(), 'base64').toString('utf8');
          const colonIdx = decoded.indexOf(':');
          if (colonIdx > 0) {
            clientId = decodeURIComponent(decoded.slice(0, colonIdx));
          }
        } catch {
          // Ignore malformed Basic header
        }
      }
    }
    const now = Math.floor(Date.now() / 1000);

    if (grantType === 'authorization_code') {
      const code = typeof req.body?.code === 'string' ? req.body.code : '';
      const redirectUri = typeof req.body?.redirect_uri === 'string' ? req.body.redirect_uri : '';
      const codeVerifier = typeof req.body?.code_verifier === 'string' ? req.body.code_verifier : '';

      if (!code.startsWith('mcpcode_')) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'Invalid authorization code.' });
        return;
      }

      const payload = verifyMcpTokenPayload<AuthCodePayload>('oauth-code', code.slice(8));
      if (!payload || payload.exp <= now) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'Authorization code is invalid or expired.' });
        return;
      }
      if (payload.cid !== clientId || payload.uri !== redirectUri) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'Client or redirect URI mismatch.' });
        return;
      }
      if (!verifyPkceS256(codeVerifier, payload.ch)) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'PKCE code_verifier check failed.' });
        return;
      }

      try {
        const fresh = await consumeAuthCodeJti(payload.jti, payload.exp);
        if (!fresh) {
          res.status(400).json({ error: 'invalid_grant', error_description: 'Authorization code has already been used.' });
          return;
        }
      } catch (err) {
        console.error('[OAuth] Error marking authorization code consumed:', err);
        res.status(500).json({ error: 'server_error', error_description: 'Could not finalize token exchange.' });
        return;
      }

      res.json(issueTokenPair(payload.cid, payload.sc || DEFAULT_SCOPE));
      return;
    }

    if (grantType === 'refresh_token') {
      const refreshToken = typeof req.body?.refresh_token === 'string' ? req.body.refresh_token : '';
      if (!refreshToken.startsWith('mcprt_')) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'Invalid refresh token.' });
        return;
      }
      const payload = verifyMcpTokenPayload<RefreshTokenPayload>('oauth-refresh', refreshToken.slice(6));
      if (!payload || payload.typ !== 'refresh' || payload.exp <= now) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'Refresh token is invalid or expired.' });
        return;
      }
      if (clientId && payload.cid !== clientId) {
        res.status(400).json({ error: 'invalid_grant', error_description: 'Client mismatch.' });
        return;
      }
      res.json(issueTokenPair(payload.cid, payload.sc || DEFAULT_SCOPE));
      return;
    }

    res.status(400).json({
      error: 'unsupported_grant_type',
      error_description: 'Supported grant types are authorization_code and refresh_token.',
    });
  });
}
