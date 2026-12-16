/** Payment report routes (FR-WS-09, FR-WS-10): the payments page, the period summary and the balances per client. */
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  outstandingResponseSchema,
  paymentListQuerySchema,
  paymentPageSchema,
  paymentSummaryQuerySchema,
  paymentSummarySchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_OK } from "../openapi/status";
import { listPaymentReport, outstandingByClient, paymentSummary } from "../services/order-payment-reports";
import { jsonContent } from "./json-content";

/** Bearer security requirement shared by every route here. */
const SECURITY = [{ bearerAuth: [] }];

/** Errors every report route can answer. */
const REPORT_ERRORS = ["VALIDATION_FAILED", "UNAUTHENTICATED", "INTERNAL_ERROR"] as const;

/**
 * Describes GET /order-payments.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const listRouteDef = (c: Container) =>
  createRoute({
    method: "get",
    path: "/order-payments",
    tags: ["orders"],
    summary: "Payments newest first with client, order and status (voided ones left out)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { query: paymentListQuerySchema },
    responses: {
      [HTTP_OK]: { description: "One page of payments", ...jsonContent(paymentPageSchema) },
      ...errorResponses(...REPORT_ERRORS),
    },
  });

/**
 * Describes GET /order-payments/summary.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const summaryRouteDef = (c: Container) =>
  createRoute({
    method: "get",
    path: "/order-payments/summary",
    tags: ["orders"],
    summary: "Collected, owed, late, method split and the last six months for a period (Cairo days)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { query: paymentSummaryQuerySchema },
    responses: {
      [HTTP_OK]: { description: "The period summary", ...jsonContent(paymentSummarySchema) },
      ...errorResponses(...REPORT_ERRORS),
    },
  });

/**
 * Describes GET /order-payments/outstanding.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const outstandingRouteDef = (c: Container) =>
  createRoute({
    method: "get",
    path: "/order-payments/outstanding",
    tags: ["orders"],
    summary: "What each client still owes, with the oldest late order and its days late",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    responses: {
      [HTTP_OK]: { description: "Balances, biggest first", ...jsonContent(outstandingResponseSchema) },
      ...errorResponses("UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Creates the payment report routes behind requireAuth. Mount before the routes with an `{id}` segment.
 *
 * @param container - Dependencies (token verifier, report repository, clock).
 * @returns A sub-app serving the three report routes.
 */
export function orderPaymentReportRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>()
    .openapi(listRouteDef(container), async (c) =>
      c.json(await listPaymentReport(container, c.get("auth"), c.req.valid("query")), HTTP_OK),
    )
    .openapi(summaryRouteDef(container), async (c) =>
      c.json(await paymentSummary(container, c.get("auth"), c.req.valid("query")), HTTP_OK),
    )
    .openapi(outstandingRouteDef(container), async (c) =>
      c.json(await outstandingByClient(container, c.get("auth")), HTTP_OK),
    );
}
