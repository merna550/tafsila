/** Pricing routes (FR-WS-23, FR-WS-24): the cost build-up of an order, applying it, price templates, similar prices and the loss list. */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  createPriceTemplateInputSchema,
  lossOrderListSchema,
  orderQuoteSchema,
  orderSchema,
  priceTemplateListSchema,
  priceTemplateSchema,
  saveOrderQuoteInputSchema,
  similarPriceListSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED, HTTP_NO_CONTENT, HTTP_OK } from "../openapi/status";
import {
  applyOrderQuote,
  createPriceTemplate,
  deletePriceTemplate,
  getOrderQuote,
  listLossOrders,
  listPriceTemplates,
  listSimilarPrices,
  saveOrderQuote,
} from "../services/order-quotes";
import { jsonContent } from "./json-content";

/** Path parameter of the routes under one order. */
const orderParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000c2" }) });

/** Path parameter of the routes that address one template. */
const templateParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000d1" }) });

/** Bearer security requirement shared by every route here. */
const SECURITY = [{ bearerAuth: [] }];

/** Tag of every pricing operation. */
const TAGS = ["pricing"];

/** The margin definition every pricing route description repeats. */
const MARGIN_NOTE =
  "Margin is a markup on cost: price = cost x (1 + margin / 100), so a cost of 4,350 EGP at 80% is 7,830 EGP. Money is in piastres; quantities in thousandths of a unit.";

/**
 * Describes GET /orders/{id}/quote.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const getQuoteRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/orders/{id}/quote",
    tags: TAGS,
    summary:
      "Read the saved cost build-up of an order, or a prefill (saved: false) from the fabric calculation, stock and workshop settings",
    description: MARGIN_NOTE,
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: orderParams },
    responses: {
      [HTTP_OK]: { description: "The quote", ...jsonContent(orderQuoteSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes PUT /orders/{id}/quote.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const putQuoteRoute = (c: Container) =>
  createRoute({
    method: "put",
    path: "/orders/{id}/quote",
    tags: TAGS,
    summary:
      "Price the lines and save the quote of an order (last save wins; the order price does not change until it is applied)",
    description: MARGIN_NOTE,
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: orderParams, body: { ...jsonContent(saveOrderQuoteInputSchema), required: true } },
    responses: {
      [HTTP_OK]: { description: "The saved quote", ...jsonContent(orderQuoteSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes POST /orders/{id}/quote/apply.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const applyRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/orders/{id}/quote/apply",
    tags: TAGS,
    summary:
      "Set the order price to the final price of its saved quote (writes a price event; refused when more was already paid)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: orderParams },
    responses: {
      [HTTP_OK]: { description: "The order with its new price", ...jsonContent(orderSchema) },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "FORBIDDEN",
        "NOT_FOUND",
        "ORDER_PAID_TOO_HIGH",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes GET /orders/{id}/similar-prices.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const similarRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/orders/{id}/similar-prices",
    tags: TAGS,
    summary:
      "What earlier orders of the same garment type sold for in the last 12 months (price, margin of its quote, month)",
    description: MARGIN_NOTE,
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: orderParams },
    responses: {
      [HTTP_OK]: { description: "The similar orders, newest first", ...jsonContent(similarPriceListSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes GET /orders/loss-list.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const lossRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/orders/loss-list",
    tags: TAGS,
    summary: "Delivered orders with a saved quote whose margin was under 15%, lowest first",
    description: MARGIN_NOTE,
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    responses: {
      [HTTP_OK]: { description: "The orders sold too cheap", ...jsonContent(lossOrderListSchema) },
      ...errorResponses("UNAUTHENTICATED", "FORBIDDEN", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes GET /price-templates.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const listTemplatesRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/price-templates",
    tags: TAGS,
    summary: "List the price templates, oldest first",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    responses: {
      [HTTP_OK]: { description: "The templates", ...jsonContent(priceTemplateListSchema) },
      ...errorResponses("UNAUTHENTICATED", "FORBIDDEN", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes POST /price-templates.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const createTemplateRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/price-templates",
    tags: TAGS,
    summary: "Save a set of cost lines and a margin as a template",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { body: { ...jsonContent(createPriceTemplateInputSchema), required: true } },
    responses: {
      [HTTP_CREATED]: { description: "The new template", ...jsonContent(priceTemplateSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "FORBIDDEN", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes DELETE /price-templates/{id}.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const deleteTemplateRoute = (c: Container) =>
  createRoute({
    method: "delete",
    path: "/price-templates/{id}",
    tags: TAGS,
    summary: "Delete a price template",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: templateParams },
    responses: {
      [HTTP_NO_CONTENT]: { description: "Deleted" },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Creates the pricing routes behind requireAuth. Mount them before the order routes: `/orders/loss-list` must
 * be matched before `/orders/{id}`.
 *
 * @param container - Dependencies (token verifier and the pricing repositories).
 * @returns A sub-app serving the pricing routes.
 */
export function orderQuoteRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>()
    .openapi(lossRoute(container), async (c) =>
      c.json({ items: await listLossOrders(container, c.get("auth")) }, HTTP_OK),
    )
    .openapi(getQuoteRoute(container), async (c) =>
      c.json(await getOrderQuote(container, c.get("auth"), c.req.valid("param").id), HTTP_OK),
    )
    .openapi(putQuoteRoute(container), async (c) =>
      c.json(
        await saveOrderQuote(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_OK,
      ),
    )
    .openapi(applyRoute(container), async (c) =>
      c.json(await applyOrderQuote(container, c.get("auth"), c.req.valid("param").id), HTTP_OK),
    )
    .openapi(similarRoute(container), async (c) =>
      c.json({ items: await listSimilarPrices(container, c.get("auth"), c.req.valid("param").id) }, HTTP_OK),
    )
    .openapi(listTemplatesRoute(container), async (c) =>
      c.json({ items: await listPriceTemplates(container, c.get("auth")) }, HTTP_OK),
    )
    .openapi(createTemplateRoute(container), async (c) =>
      c.json(await createPriceTemplate(container, c.get("auth"), c.req.valid("json")), HTTP_CREATED),
    )
    .openapi(deleteTemplateRoute(container), async (c) => {
      await deletePriceTemplate(container, c.get("auth"), c.req.valid("param").id);
      return c.body(null, HTTP_NO_CONTENT);
    });
}
