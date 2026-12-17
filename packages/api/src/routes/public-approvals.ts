/** Public approval routes (FR-WS-20): the client reads her order spec, approves it or leaves a note, without an account. The token in the path is the only credential. */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  approvalNoteInputSchema,
  approvalStatusResponseSchema,
  MAX_APPROVAL_TOKEN_INPUT,
  publicApprovalSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { ipRateLimit } from "../middleware/rate-limit";
import type { AppEnv } from "../middleware/request-id";
import { errorResponses } from "../openapi/responses";
import { HTTP_OK } from "../openapi/status";
import { approvePublicApproval, notePublicApproval, readPublicApproval } from "../services/order-approvals";
import { jsonContent } from "./json-content";

/** Requests one address may send per minute to all three routes together (NFR-04). */
const PUBLIC_LIMIT_PER_MINUTE = 30;
/** One minute in milliseconds. */
const MINUTE_MS = 60_000;

/** Path parameter: the token of the link. Its shape is checked by the use case, so a bad one is the same 404 as a wrong one. */
const tokenParams = z.object({
  token: z.string().max(MAX_APPROVAL_TOKEN_INPUT).meta({ example: "AbCdEfGhIjKlMnOpQrStUv" }),
});

/** Tag of every operation here. */
const TAGS = ["approval"];

/** What every route says about the token. */
const TOKEN_NOTE =
  "A wrong, malformed, expired or superseded token all answer the same 404 NOT_FOUND, and so does a server where public links are off. The token is the only credential.";

/**
 * Describes the three routes, all behind one limiter.
 *
 * @param limiter - Shared per-address limiter.
 * @returns The get, approve and note route definitions.
 */
function routeDefs(limiter: ReturnType<typeof ipRateLimit>) {
  const notFound = errorResponses("NOT_FOUND", "RATE_LIMITED", "INTERNAL_ERROR");
  const getDef = createRoute({
    tags: TAGS,
    description: TOKEN_NOTE,
    middleware: [limiter] as const,
    method: "get",
    path: "/public/approvals/{token}",
    summary: "Read the spec the client is asked to approve (marks the link opened the first time)",
    request: { params: tokenParams },
    responses: {
      [HTTP_OK]: {
        description: "The frozen spec, the workshop name and a 5 minute photo URL",
        ...jsonContent(publicApprovalSchema),
      },
      ...notFound,
    },
  });
  const approveDef = createRoute({
    tags: TAGS,
    description: TOKEN_NOTE,
    middleware: [limiter] as const,
    method: "post",
    path: "/public/approvals/{token}/approve",
    summary: "Approve the spec (idempotent; moves an order in waiting_deposit to measuring once)",
    request: { params: tokenParams },
    responses: {
      [HTTP_OK]: { description: "The link is approved", ...jsonContent(approvalStatusResponseSchema) },
      ...notFound,
    },
  });
  const noteDef = createRoute({
    tags: TAGS,
    description: TOKEN_NOTE,
    middleware: [limiter] as const,
    method: "post",
    path: "/public/approvals/{token}/note",
    summary: "Leave a note of up to 500 characters (the last one wins; ignored once approved)",
    request: { params: tokenParams, body: { ...jsonContent(approvalNoteInputSchema), required: true } },
    responses: {
      [HTTP_OK]: { description: "The state after the note", ...jsonContent(approvalStatusResponseSchema) },
      ...errorResponses("VALIDATION_FAILED", "NOT_FOUND", "RATE_LIMITED", "INTERNAL_ERROR"),
    },
  });
  return { getDef, approveDef, noteDef };
}

/**
 * Creates the public approval routes (no authentication). One limiter serves the three routes, so an address cannot spread attempts across them.
 *
 * @param container - Dependencies (approvals, photo storage, clock, the public switch).
 * @returns A sub-app serving /public/approvals/{token}, /approve and /note.
 */
export function publicApprovalRoutes(container: Container): OpenAPIHono<AppEnv> {
  const { getDef, approveDef, noteDef } = routeDefs(
    ipRateLimit({
      limit: PUBLIC_LIMIT_PER_MINUTE,
      windowMs: MINUTE_MS,
      now: () => container.clock.now().getTime(),
    }),
  );
  return new OpenAPIHono<AppEnv>()
    .openapi(getDef, async (c) => {
      c.header("cache-control", "no-store");
      return c.json(await readPublicApproval(container, c.req.valid("param").token), HTTP_OK);
    })
    .openapi(approveDef, async (c) => {
      c.header("cache-control", "no-store");
      return c.json(await approvePublicApproval(container, c.req.valid("param").token), HTTP_OK);
    })
    .openapi(noteDef, async (c) => {
      c.header("cache-control", "no-store");
      return c.json(
        await notePublicApproval(container, c.req.valid("param").token, c.req.valid("json")),
        HTTP_OK,
      );
    });
}
