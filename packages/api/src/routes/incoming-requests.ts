/** Owner-side request routes (FR-WS-19): list the requests from the workshop's link, accept one into an order, decline one. */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  acceptRequestInputSchema,
  acceptRequestResponseSchema,
  listRequestsQuerySchema,
  listRequestsResponseSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_NO_CONTENT, HTTP_OK } from "../openapi/status";
import {
  acceptIncomingRequest,
  declineIncomingRequest,
  listIncomingRequests,
} from "../services/incoming-request-review";
import { jsonContent } from "./json-content";

/** Path parameter of the routes that address one request. */
const idParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000f1" }) });

/** Bearer security requirement shared by every route here. */
const SECURITY = [{ bearerAuth: [] }];

/**
 * Describes GET /requests.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const listRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/requests",
    tags: ["workshop"],
    summary:
      "List the requests sent through the workshop's link, newest first, with 5-minute signed photo URLs and the count of new ones",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { query: listRequestsQuerySchema },
    responses: {
      [HTTP_OK]: { description: "One page of requests", ...jsonContent(listRequestsResponseSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes POST /requests/{id}/accept.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const acceptRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/requests/{id}/accept",
    tags: ["workshop"],
    summary:
      "Accept a new request in one step: find the client by phone or create her, create the order at waiting for deposit with the photos",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams, body: { ...jsonContent(acceptRequestInputSchema), required: true } },
    responses: {
      [HTTP_OK]: { description: "The new order", ...jsonContent(acceptRequestResponseSchema) },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "REQUEST_ALREADY_HANDLED",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes POST /requests/{id}/decline.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const declineRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/requests/{id}/decline",
    tags: ["workshop"],
    summary: "Decline a new request; it is deleted with its photos after 30 days",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams },
    responses: {
      [HTTP_NO_CONTENT]: { description: "Declined" },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "REQUEST_ALREADY_HANDLED",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Creates the owner-side request routes behind requireAuth.
 *
 * @param container - Dependencies (token verifier, request and order repositories, both photo storages).
 * @returns A sub-app serving the three routes.
 */
export function incomingRequestRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>()
    .openapi(listRoute(container), async (c) =>
      c.json(await listIncomingRequests(container, c.get("auth"), c.req.valid("query")), HTTP_OK),
    )
    .openapi(acceptRoute(container), async (c) =>
      c.json(
        await acceptIncomingRequest(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_OK,
      ),
    )
    .openapi(declineRoute(container), async (c) => {
      await declineIncomingRequest(container, c.get("auth"), c.req.valid("param").id);
      return c.body(null, HTTP_NO_CONTENT);
    });
}
