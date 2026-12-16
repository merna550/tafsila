/** Fabric stock routes (FR-WS-25): items, purchases, uses on an order, adjustments and a summary of low items and value. */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  createStockItemInputSchema,
  createStockMovementInputSchema,
  listStockQuerySchema,
  orderStockUseListSchema,
  stockItemListSchema,
  stockItemSchema,
  stockMovementListSchema,
  stockMovementResultSchema,
  stockSummarySchema,
  updateStockItemInputSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED, HTTP_NO_CONTENT, HTTP_OK } from "../openapi/status";
import {
  createStockItem,
  deleteStockItem,
  getStockSummary,
  listOrderStockUses,
  listStock,
  listStockMovements,
  recordStockMovement,
  updateStockItem,
} from "../services/stock";
import { jsonContent } from "./json-content";

/** Path parameter of the routes that address one item. */
const idParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000a1" }) });

/** Bearer security requirement shared by every route here. */
const SECURITY = [{ bearerAuth: [] }];

/** Tag of every stock operation. */
const TAGS = ["stock"];

/**
 * Describes GET /stock.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const listRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/stock",
    tags: TAGS,
    summary: "List stock items, filtered by kind or search text (archived ones only with archived=true)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { query: listStockQuerySchema },
    responses: {
      [HTTP_OK]: { description: "The items", ...jsonContent(stockItemListSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes GET /stock/summary.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const summaryRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/stock/summary",
    tags: TAGS,
    summary: "Count of items, the low ones and the stock value (value is null without the money permission)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    responses: {
      [HTTP_OK]: { description: "The summary", ...jsonContent(stockSummarySchema) },
      ...errorResponses("UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes POST /stock.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const createRouteDef = (c: Container) =>
  createRoute({
    method: "post",
    path: "/stock",
    tags: TAGS,
    summary: "Add an item with quantity 0 (add stock with a purchase movement)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { body: { ...jsonContent(createStockItemInputSchema), required: true } },
    responses: {
      [HTTP_CREATED]: { description: "The new item", ...jsonContent(stockItemSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes PATCH /stock/{id}.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const updateRoute = (c: Container) =>
  createRoute({
    method: "patch",
    path: "/stock/{id}",
    tags: TAGS,
    summary: "Change an item's details, or archive or restore it (the quantity only moves with movements)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams, body: { ...jsonContent(updateStockItemInputSchema), required: true } },
    responses: {
      [HTTP_OK]: { description: "The item", ...jsonContent(stockItemSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "STOCK_ITEM_NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes DELETE /stock/{id}.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const deleteRoute = (c: Container) =>
  createRoute({
    method: "delete",
    path: "/stock/{id}",
    tags: TAGS,
    summary: "Delete an item that has no movements (otherwise archive it)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams },
    responses: {
      [HTTP_NO_CONTENT]: { description: "Deleted" },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "STOCK_ITEM_NOT_FOUND",
        "STOCK_ITEM_HAS_MOVEMENTS",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes POST /stock/{id}/movements.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const movementRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/stock/{id}/movements",
    tags: TAGS,
    summary:
      "Record a purchase, a use (optionally for an order) or an adjustment; the quantity never goes below 0",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams, body: { ...jsonContent(createStockMovementInputSchema), required: true } },
    responses: {
      [HTTP_CREATED]: { description: "The movement and the item", ...jsonContent(stockMovementResultSchema) },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "STOCK_ITEM_NOT_FOUND",
        "STOCK_NOT_ENOUGH",
        "STOCK_ITEM_ARCHIVED",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes GET /stock/{id}/movements.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const movementsRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/stock/{id}/movements",
    tags: TAGS,
    summary: "Read the movements of an item, newest first",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams },
    responses: {
      [HTTP_OK]: { description: "The movements", ...jsonContent(stockMovementListSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "STOCK_ITEM_NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes GET /orders/{id}/stock-uses.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const orderUsesRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/orders/{id}/stock-uses",
    tags: TAGS,
    summary: "Read the stock used on an order, newest first, with the item name and colour",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams },
    responses: {
      [HTTP_OK]: { description: "The uses", ...jsonContent(orderStockUseListSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Creates the /stock routes behind requireAuth.
 *
 * @param container - Dependencies (token verifier, stock and order repositories).
 * @returns A sub-app serving the eight stock routes.
 */
export function stockRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>()
    .openapi(listRoute(container), async (c) =>
      c.json({ items: await listStock(container, c.get("auth"), c.req.valid("query")) }, HTTP_OK),
    )
    .openapi(summaryRoute(container), async (c) =>
      c.json(await getStockSummary(container, c.get("auth")), HTTP_OK),
    )
    .openapi(createRouteDef(container), async (c) =>
      c.json(await createStockItem(container, c.get("auth"), c.req.valid("json")), HTTP_CREATED),
    )
    .openapi(updateRoute(container), async (c) =>
      c.json(
        await updateStockItem(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_OK,
      ),
    )
    .openapi(deleteRoute(container), async (c) => {
      await deleteStockItem(container, c.get("auth"), c.req.valid("param").id);
      return c.body(null, HTTP_NO_CONTENT);
    })
    .openapi(movementRoute(container), async (c) =>
      c.json(
        await recordStockMovement(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_CREATED,
      ),
    )
    .openapi(movementsRoute(container), async (c) =>
      c.json({ items: await listStockMovements(container, c.get("auth"), c.req.valid("param").id) }, HTTP_OK),
    )
    .openapi(orderUsesRoute(container), async (c) =>
      c.json({ items: await listOrderStockUses(container, c.get("auth"), c.req.valid("param").id) }, HTTP_OK),
    );
}
