import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  addInventoryForShop,
  createProductForShop,
  fetchOrdersForShop,
  resolveDailyCrumbShop,
  ServiceError,
} from './marketplaceService.ts';

function jsonResult(payload: unknown, isError = false) {
  return {
    ...(isError ? { isError: true } : {}),
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function handleToolError(err: unknown) {
  if (err instanceof ServiceError) {
    return jsonResult(
      {
        ok: false,
        error: err.message,
        code: err.code,
      },
      true
    );
  }
  console.error('[MCP] Tool execution error:', err);
  return jsonResult(
    {
      ok: false,
      error: 'An unexpected internal error occurred while executing the tool.',
      code: 'INTERNAL_ERROR',
    },
    true
  );
}

const IngredientInputSchema = z.object({
  material_id: z
    .string()
    .nullish()
    .describe(
      'Existing raw material ID from The Daily Crumb Bakery inventory (e.g. "mat-flour"). Optional if name is supplied.'
    ),
  name: z
    .string()
    .nullish()
    .describe(
      'Name of an existing raw material in The Daily Crumb Bakery inventory (e.g. "Stone-Ground Heritage Bread Flour" or "flour").'
    ),
  quantity: z
    .number()
    .positive()
    .describe('Quantity of this ingredient required per single unit of the product.'),
  unit: z
    .string()
    .nullish()
    .describe(
      'Unit of measure (must match or convert cleanly to the inventory record unit, e.g. kg, g, doz, pods).'
    ),
});

const CreateProductSchema = z.object({
  name: z.string().min(1).max(160).describe('Product display name.'),
  description: z
    .string()
    .min(1)
    .max(1500)
    .describe('Product description shown on the storefront and catalogue.'),
  category: z
    .string()
    .min(1)
    .describe('Product category (e.g. "Bakery" or "Desserts").'),
  price: z.coerce.number().positive().describe('Unit selling price in USD.'),
  product_type: z
    .string()
    .min(1)
    .describe('Either READY_MADE (shelf stock) or MADE_TO_ORDER (prepared per customer order).'),
  preparation_time: z
    .union([z.coerce.number().nonnegative(), z.string().min(1)])
    .nullish()
    .describe(
      'Optional preparation lead time in hours (e.g. 24) or readable text (e.g. "24 hours", "2 days").'
    ),
  ingredients: z
    .array(IngredientInputSchema)
    .nullish()
    .describe(
      'Optional recipe ingredients referencing existing inventory records for The Daily Crumb Bakery.'
    ),
});

const AddInventorySchema = z.object({
  item_name: z
    .string()
    .min(1)
    .max(160)
    .describe('Name of the raw material or ready-made finished good.'),
  item_type: z
    .string()
    .min(1)
    .describe(
      'Existing Marketlane inventory type: RAW_MATERIAL (ingredients) or FINISHED_GOOD (Ready-Made counter stock).'
    ),
  category: z
    .string()
    .min(1)
    .max(100)
    .describe(
      'Inventory category (e.g. "Grains & Flours", "Dairy & Fats", "Spices & Aromatics", "Bakery").'
    ),
  unit: z
    .string()
    .min(1)
    .max(40)
    .describe('Unit of measure (e.g. "kg", "g", "doz", "pods", "L", "units").'),
  quantity: z.coerce
    .number()
    .positive()
    .describe('Positive quantity to add to stock. Negative values are rejected.'),
  minimum_stock: z.coerce
    .number()
    .nonnegative()
    .nullish()
    .describe(
      'Optional minimum stock / par level threshold (used when creating a new inventory record).'
    ),
});

const FetchOrdersSchema = z.object({
  order_status: z
    .string()
    .nullish()
    .describe(
      'Optional filter by status: Pending, In Production, Ready for Pickup, or Picked Up.'
    ),
  start_date: z
    .string()
    .nullish()
    .describe('Optional inclusive start date filter (YYYY-MM-DD, "today", or "yesterday").'),
  end_date: z
    .string()
    .nullish()
    .describe('Optional inclusive end date filter (YYYY-MM-DD, "today", or "yesterday").'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .nullish()
    .describe('Maximum number of orders to return (1–100, default 50).'),
});

function normalizeMcpProductType(raw: string): 'READY_MADE' | 'MADE_TO_ORDER' {
  const token = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (token === 'READY_MADE' || token === 'READYMADE' || token === 'SHELF') {
    return 'READY_MADE';
  }
  if (token === 'MADE_TO_ORDER' || token === 'CUSTOM') {
    return 'MADE_TO_ORDER';
  }
  throw new ServiceError(
    `Invalid product_type "${raw}". Use READY_MADE or MADE_TO_ORDER.`,
    400,
    'INVALID_PRODUCT_TYPE'
  );
}

function normalizeMcpItemType(raw: string): 'RAW_MATERIAL' | 'FINISHED_GOOD' {
  const token = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (token === 'RAW_MATERIAL' || token === 'RAWMATERIAL' || token === 'INGREDIENT') {
    return 'RAW_MATERIAL';
  }
  if (token === 'FINISHED_GOOD' || token === 'FINISHEDGOOD' || token === 'READY_MADE') {
    return 'FINISHED_GOOD';
  }
  throw new ServiceError(
    `Invalid item_type "${raw}". Use RAW_MATERIAL or FINISHED_GOOD.`,
    400,
    'INVALID_ITEM_TYPE'
  );
}

function resolveOptionalDateKeyword(raw: string | null | undefined): string | undefined {
  if (!raw || !raw.trim()) return undefined;
  const key = raw.trim().toLowerCase();
  if (key === 'today') {
    return new Date().toISOString().slice(0, 10);
  }
  if (key === 'yesterday') {
    const d = new Date(Date.now() - 86_400_000);
    return d.toISOString().slice(0, 10);
  }
  return raw.trim();
}

export function createBakeryMcpServer(): McpServer {
  const server = new McpServer(
    {
      name: 'marketlane-daily-crumb-mcp',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // Tool 1: create_product
  server.registerTool(
    'create_product',
    {
      title: 'Create Bakery Product',
      description:
        'Create a new READY_MADE or MADE_TO_ORDER product in The Daily Crumb Bakery catalogue. Checks for duplicates and validates any linked ingredients against existing bakery raw-material inventory.',
      inputSchema: CreateProductSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        const shop = await resolveDailyCrumbShop();
        const normalizedType = normalizeMcpProductType(args.product_type);
        const result = await createProductForShop(shop.id, {
          name: args.name,
          description: args.description,
          category: args.category,
          price: args.price,
          productType: normalizedType,
          preparationTime:
            args.preparation_time ?? (normalizedType === 'MADE_TO_ORDER' ? 24 : 0),
          ingredients: args.ingredients?.map((ing) => ({
            materialId: ing.material_id || undefined,
            name: ing.name || undefined,
            quantityPerUnit: ing.quantity,
            unit: ing.unit || undefined,
          })),
        });

        return jsonResult({
          ok: true,
          shop: { id: shop.id, name: shop.name },
          message: `Created "${result.product.name}" in ${shop.name}'s catalogue.`,
          product: result.product,
          ...(result.stockCappedFrom !== undefined
            ? {
                note: `Initial stock capped from ${result.stockCappedFrom} to ${result.product.stockCount} due to raw material availability.`,
              }
            : {}),
        });
      } catch (err) {
        return handleToolError(err);
      }
    }
  );

  // Tool 2: add_inventory
  server.registerTool(
    'add_inventory',
    {
      title: 'Add Bakery Inventory',
      description:
        'Increase stock for an existing RAW_MATERIAL or FINISHED_GOOD in The Daily Crumb Bakery when name, type, and unit match, or create a new raw material record when no match exists. Rejects negative quantities and avoids duplicate records.',
      inputSchema: AddInventorySchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        const shop = await resolveDailyCrumbShop();
        const result = await addInventoryForShop(shop.id, {
          itemName: args.item_name,
          itemType: normalizeMcpItemType(args.item_type),
          category: args.category,
          unit: args.unit,
          quantity: args.quantity,
          minimumStock: args.minimum_stock ?? undefined,
        });

        return jsonResult({
          ok: true,
          shop: { id: shop.id, name: shop.name },
          action: result.action,
          item_type: result.itemType,
          previous_quantity: result.previousQuantity,
          added_quantity: result.addedQuantity,
          new_quantity: result.newQuantity,
          unit: result.unit,
          ...(result.deductedRawMaterials !== undefined
            ? { deducted_raw_materials: result.deductedRawMaterials }
            : {}),
          item: result.record,
        });
      } catch (err) {
        return handleToolError(err);
      }
    }
  );

  // Tool 3: fetch_orders (READ-ONLY)
  server.registerTool(
    'fetch_orders',
    {
      title: 'Fetch Bakery Orders',
      description:
        'Read-only lookup of existing orders belonging to The Daily Crumb Bakery with optional filters for order_status, start_date, end_date, and limit.',
      inputSchema: FetchOrdersSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        const shop = await resolveDailyCrumbShop();
        const orderStatus =
          args.order_status && args.order_status.trim()
            ? args.order_status.trim()
            : undefined;
        const startDate = resolveOptionalDateKeyword(args.start_date);
        const endDate = resolveOptionalDateKeyword(args.end_date);
        const limit = args.limit ?? undefined;

        const orders = await fetchOrdersForShop(shop.id, {
          orderStatus,
          startDate,
          endDate,
          limit,
        });

        return jsonResult({
          ok: true,
          shop: { id: shop.id, name: shop.name },
          generated_at_utc: new Date().toISOString(),
          count: orders.length,
          filters: {
            order_status: orderStatus ?? null,
            start_date: startDate ?? null,
            end_date: endDate ?? null,
            limit: limit ?? 50,
          },
          orders,
        });
      } catch (err) {
        return handleToolError(err);
      }
    }
  );

  return server;
}
