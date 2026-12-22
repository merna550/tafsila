/** Workshop routes of the client approval (FR-WS-20): make the link of an order, read where it stands, and change an approved order through a change request. */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  changeRequestInputSchema,
  orderApprovalLinkSchema,
  orderApprovalStateSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED, HTTP_OK } from "../openapi/status";
import { createChangeRequest, createOrderApproval, getOrderApproval } from "../services/order-approvals";
import { jsonContent } from "./json-content";

/** Path parameter: the order. */
const orderParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000c1" }) });

/**
 * Describes POST /orders/{id}/approval.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const postRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/orders/{id}/approval",
    tags: ["approval"],
    summary:
      "Make the client approval link of an order (freezes the spec; an older link stops working; 404 when public links are off)",
    security: [{ bearerAuth: [] }],
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: orderParams },
    responses: {
      [HTTP_CREATED]: {
        description: "The link to send to the client",
        ...jsonContent(orderApprovalLinkSchema),
      },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "FORBIDDEN",
        "NOT_FOUND",
        "ORDER_ALREADY_APPROVED",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes GET /orders/{id}/approval.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const getRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/orders/{id}/approval",
    tags: ["approval"],
    summary: "Read where the live approval link of an order stands (never the token or its hash)",
    security: [{ bearerAuth: [] }],
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: orderParams },
    responses: {
      [HTTP_OK]: { description: "State of the live link", ...jsonContent(orderApprovalStateSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes POST /orders/{id}/change-requests.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const changeRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/orders/{id}/change-requests",
    tags: ["approval"],
    summary:
      "Change an approved order (price, due date, fabric, lining, pattern version) with a reason; logs the difference and makes a new approval link (the old one stops working)",
    security: [{ bearerAuth: [] }],
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: {
      params: orderParams,
      body: { required: true, ...jsonContent(changeRequestInputSchema) },
    },
    responses: {
      [HTTP_CREATED]: {
        description: "The new link to send to the client",
        ...jsonContent(orderApprovalLinkSchema),
      },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "FORBIDDEN",
        "NOT_FOUND",
        "CHANGE_REQUEST_NOT_NEEDED",
        "ORDER_PAID_TOO_HIGH",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Creates the workshop approval routes behind requireAuth.
 *
 * @param container - Dependencies.
 * @returns A sub-app serving the approval routes of an order.
 */
export function orderApprovalRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>()
    .openapi(postRoute(container), async (c) => {
      c.header("cache-control", "no-store");
      return c.json(
        await createOrderApproval(container, c.get("auth"), c.req.valid("param").id),
        HTTP_CREATED,
      );
    })
    .openapi(getRoute(container), async (c) => {
      c.header("cache-control", "no-store");
      return c.json(await getOrderApproval(container, c.get("auth"), c.req.valid("param").id), HTTP_OK);
    })
    .openapi(changeRoute(container), async (c) => {
      c.header("cache-control", "no-store");
      const { id } = c.req.valid("param");
      return c.json(
        await createChangeRequest(container, c.get("auth"), id, c.req.valid("json")),
        HTTP_CREATED,
      );
    });
}
