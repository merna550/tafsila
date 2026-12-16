/** Order routes (FR-ORD-01..05): CRUD, stage changes and payments of the signed-in user's orders. Each route validates, calls one use case, maps the result. */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  changeOrderStageInputSchema,
  createOrderInputSchema,
  listOrdersQuerySchema,
  orderEventListSchema,
  orderEventSchema,
  orderMessageInputSchema,
  orderPageSchema,
  orderSchema,
  updateOrderInputSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED, HTTP_NO_CONTENT, HTTP_OK } from "../openapi/status";
import {
  changeOrderStage,
  createOrder,
  deleteOrder,
  getOrder,
  listOrderEvents,
  listOrders,
  recordOrderMessage,
  updateOrder,
} from "../services/orders";
import { jsonContent } from "./json-content";

/** Path parameter shared by the routes that address one order. */
const idParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000b1" }) });

/** Bearer security requirement shared by every route here. */
const SECURITY = [{ bearerAuth: [] }];

/**
 * Describes POST /orders.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const createOrderRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/orders",
    tags: ["orders"],
    summary: "Create an order for one of your clients",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { body: { ...jsonContent(createOrderInputSchema), required: true } },
    responses: {
      [HTTP_CREATED]: { description: "The new order", ...jsonContent(orderSchema) },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "ORDER_PAID_TOO_HIGH",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes GET /orders.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const listRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/orders",
    tags: ["orders"],
    summary:
      "List orders (newest first), optionally of one stage or client, matching a search text or with an appointment on one Cairo day",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { query: listOrdersQuerySchema },
    responses: {
      [HTTP_OK]: { description: "One page of orders", ...jsonContent(orderPageSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes GET /orders/{id}.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const getRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/orders/{id}",
    tags: ["orders"],
    summary: "Read one order",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams },
    responses: {
      [HTTP_OK]: { description: "The order", ...jsonContent(orderSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes PATCH /orders/{id}.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const patchRoute = (c: Container) =>
  createRoute({
    method: "patch",
    path: "/orders/{id}",
    tags: ["orders"],
    summary: "Edit an order: title, price, paid amount (record a payment), due date, notes",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams, body: { ...jsonContent(updateOrderInputSchema), required: true } },
    responses: {
      [HTTP_OK]: { description: "The updated order", ...jsonContent(orderSchema) },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "ORDER_PAID_TOO_HIGH",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes POST /orders/{id}/stage.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const stageRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/orders/{id}/stage",
    tags: ["orders"],
    summary: "Move an order to another stage",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams, body: { ...jsonContent(changeOrderStageInputSchema), required: true } },
    responses: {
      [HTTP_OK]: { description: "The updated order", ...jsonContent(orderSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes GET /orders/{id}/events.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const eventsRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/orders/{id}/events",
    tags: ["orders"],
    summary: "Read the history of an order (created, stage changes), oldest first",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams },
    responses: {
      [HTTP_OK]: { description: "The events", ...jsonContent(orderEventListSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes POST /orders/{id}/messages.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const messageRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/orders/{id}/messages",
    tags: ["orders"],
    summary: "Record that a ready WhatsApp message was opened for an order (the kind only, never the text)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams, body: { ...jsonContent(orderMessageInputSchema), required: true } },
    responses: {
      [HTTP_CREATED]: { description: "The new history event", ...jsonContent(orderEventSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes DELETE /orders/{id}.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const deleteRoute = (c: Container) =>
  createRoute({
    method: "delete",
    path: "/orders/{id}",
    tags: ["orders"],
    summary: "Delete an order",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams },
    responses: {
      [HTTP_NO_CONTENT]: { description: "Deleted" },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Creates the /orders routes behind requireAuth.
 *
 * @param container - Dependencies (token verifier, order and client repositories).
 * @returns A sub-app serving the eight order routes.
 */
export function orderRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>()
    .openapi(createOrderRoute(container), async (c) =>
      c.json(await createOrder(container, c.get("auth"), c.req.valid("json")), HTTP_CREATED),
    )
    .openapi(listRoute(container), async (c) =>
      c.json(await listOrders(container, c.get("auth"), c.req.valid("query")), HTTP_OK),
    )
    .openapi(getRoute(container), async (c) =>
      c.json(await getOrder(container, c.get("auth"), c.req.valid("param").id), HTTP_OK),
    )
    .openapi(patchRoute(container), async (c) =>
      c.json(
        await updateOrder(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_OK,
      ),
    )
    .openapi(stageRoute(container), async (c) =>
      c.json(
        await changeOrderStage(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_OK,
      ),
    )
    .openapi(eventsRoute(container), async (c) =>
      c.json({ items: await listOrderEvents(container, c.get("auth"), c.req.valid("param").id) }, HTTP_OK),
    )
    .openapi(messageRoute(container), async (c) =>
      c.json(
        await recordOrderMessage(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_CREATED,
      ),
    )
    .openapi(deleteRoute(container), async (c) => {
      await deleteOrder(container, c.get("auth"), c.req.valid("param").id);
      return c.body(null, HTTP_NO_CONTENT);
    });
}
