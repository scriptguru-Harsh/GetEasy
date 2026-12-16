# Marketlane MCP Integration — Deployment & Usage

Marketlane exposes a single stateless **Model Context Protocol (MCP)** endpoint over Streamable HTTP scoped exclusively to **The Daily Crumb Bakery**:

```text
https://YOUR-VERCEL-DOMAIN/api/mcp
```

> **Stack note:** This project runs on Vite + React with a shared Express backend (`server/app.ts`), `server.ts` for local/Node hosting, and `api/index.ts` + `vercel.json` for a single unified Vercel deployment. Both the storefront/seller UI and the MCP endpoint share the same Turso/libSQL database (`server/db.ts`) and service functions (`server/marketplaceService.ts`).

## Required Environment Variables

Configure these in your Vercel project settings (and in your server environment / Secrets panel):

- `TURSO_DATABASE_URL` — Your Turso database URL (for example, `libsql://your-db-org.turso.io`). During local development only, if omitted, `@libsql/client` stores data in `./data/marketlane.db`.
- `TURSO_AUTH_TOKEN` — Auth token for your Turso database.
- `MCP_AUTH_TOKEN` — High-entropy bearer secret required on `Authorization: Bearer <token>` requests to `/api/mcp`. If unset, `/api/mcp` stays disabled and returns `503`.
- `SESSION_SECRET` *(recommended for Vercel)* — Secret key (at least 16 characters) used to sign seller/customer session tokens across serverless invocations.
- `MCP_ALLOWED_ORIGIN` *(optional)* — Exact origin header if a browser-based MCP client calls `/api/mcp` directly.

## Exposed MCP Tools (The Daily Crumb Bakery Only)

1. `create_product` — Creates a `READY_MADE` or `MADE_TO_ORDER` product after checking for duplicates and validating any optional ingredient links against existing bakery inventory (`raw_materials`).
2. `add_inventory` — Supports `RAW_MATERIAL` and `FINISHED_GOOD`. Increases quantity when an existing record matches by type and unit (preserving all other fields), creates a new raw-material record when no match exists, and rejects negative quantities or unit mismatches.
3. `fetch_orders` — Read-only retrieval of The Daily Crumb Bakery orders with optional `order_status`, `start_date` (`YYYY-MM-DD`), `end_date` (`YYYY-MM-DD`), and `limit` (`1`–`100`) filters.

## Example Client Connection

Send `POST https://YOUR-VERCEL-DOMAIN/api/mcp` with headers:

- `Authorization: Bearer <MCP_AUTH_TOKEN>`
- `Content-Type: application/json`
- `Accept: application/json, text/event-stream`
