/** Workshop route of the client approval (FR-WS-20): make the link of an order. */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { orderApprovalLinkSchema } from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED } from "../openapi/status";
import { createOrderApproval } from "../services/order-approvals";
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
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Creates the workshop approval route behind requireAuth.
 *
 * @param container - Dependencies.
 * @returns A sub-app serving POST /orders/{id}/approval.
 */
export function orderApprovalRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>().openapi(postRoute(container), async (c) => {
    c.header("cache-control", "no-store");
    return c.json(await createOrderApproval(container, c.get("auth"), c.req.valid("param").id), HTTP_CREATED);
  });
}
