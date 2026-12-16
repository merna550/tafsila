/** Order payment routes (FR-WS-08, FR-ORD-04): record a payment, read the ledger of an order and void a mistake. */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  createOrderPaymentInputSchema,
  orderPaymentListSchema,
  orderPaymentSchema,
  voidOrderPaymentInputSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED, HTTP_OK } from "../openapi/status";
import { listOrderPayments, recordOrderPayment, voidOrderPayment } from "../services/order-payments";
import { jsonContent } from "./json-content";

/** Path parameter of the routes under one order. */
const orderParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000c2" }) });

/** Path parameter of the routes that address one payment. */
const paymentParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000e1" }) });

/** Bearer security requirement shared by every route here. */
const SECURITY = [{ bearerAuth: [] }];

/**
 * Describes POST /orders/{id}/payments.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const createRouteDef = (c: Container) =>
  createRoute({
    method: "post",
    path: "/orders/{id}/payments",
    tags: ["orders"],
    summary: "Record a payment on an order (the order's paid amount is the sum of its live payments)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: orderParams, body: { ...jsonContent(createOrderPaymentInputSchema), required: true } },
    responses: {
      [HTTP_CREATED]: { description: "The new payment", ...jsonContent(orderPaymentSchema) },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "ORDER_PAID_TOO_HIGH",
        "PAYMENT_DATE_IN_FUTURE",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes GET /orders/{id}/payments.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const listRouteDef = (c: Container) =>
  createRoute({
    method: "get",
    path: "/orders/{id}/payments",
    tags: ["orders"],
    summary: "Read the payments of an order, oldest first, voided ones included",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: orderParams },
    responses: {
      [HTTP_OK]: { description: "The payments", ...jsonContent(orderPaymentListSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes POST /order-payments/{id}/void.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const voidRouteDef = (c: Container) =>
  createRoute({
    method: "post",
    path: "/order-payments/{id}/void",
    tags: ["orders"],
    summary: "Void a payment with a reason (a payment is never deleted)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: paymentParams, body: { ...jsonContent(voidOrderPaymentInputSchema), required: true } },
    responses: {
      [HTTP_OK]: { description: "The voided payment", ...jsonContent(orderPaymentSchema) },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "ORDER_PAYMENT_NOT_FOUND",
        "ORDER_PAYMENT_VOIDED",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Creates the order payment routes behind requireAuth.
 *
 * @param container - Dependencies (token verifier, order, payment and profile repositories).
 * @returns A sub-app serving the three payment routes.
 */
export function orderPaymentRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>()
    .openapi(createRouteDef(container), async (c) =>
      c.json(
        await recordOrderPayment(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_CREATED,
      ),
    )
    .openapi(listRouteDef(container), async (c) =>
      c.json({ items: await listOrderPayments(container, c.get("auth"), c.req.valid("param").id) }, HTTP_OK),
    )
    .openapi(voidRouteDef(container), async (c) =>
      c.json(
        await voidOrderPayment(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_OK,
      ),
    );
}
