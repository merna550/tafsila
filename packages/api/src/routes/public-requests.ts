/** Public request route (FR-WS-18): a client without an account sends a request to a workshop through its link. The first public write path. */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  createIncomingRequestInputSchema,
  createIncomingRequestResponseSchema,
  MAX_SLUG_INPUT,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { ipRateLimit } from "../middleware/rate-limit";
import type { AppEnv } from "../middleware/request-id";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED } from "../openapi/status";
import { createIncomingRequest } from "../services/incoming-requests";
import { jsonContent } from "./json-content";

/** Requests one address may send per hour: a burst of this size, then one more every 6 minutes (NFR-04). */
const REQUESTS_PER_HOUR = 10;
/** One hour in milliseconds. */
const HOUR_MS = 3_600_000;

/** Path parameter: the workshop's link name. */
const slugParams = z.object({ slug: z.string().max(MAX_SLUG_INPUT).meta({ example: "pro-workshop" }) });

/**
 * Describes POST /public/workshops/{slug}/requests.
 *
 * @param c - Dependencies (clock for the limiter).
 * @returns The route definition.
 */
const postRouteDef = (c: Container) =>
  createRoute({
    method: "post",
    path: "/public/workshops/{slug}/requests",
    tags: ["workshop"],
    summary:
      "Send a request to a workshop through its public link (no account; 404 when the link is off; returns signed photo upload URLs only)",
    middleware: [
      ipRateLimit({
        limit: REQUESTS_PER_HOUR,
        windowMs: HOUR_MS,
        now: () => c.clock.now().getTime(),
      }),
    ] as const,
    request: {
      params: slugParams,
      body: { ...jsonContent(createIncomingRequestInputSchema), required: true },
    },
    responses: {
      [HTTP_CREATED]: {
        description: "The request was received; upload the photos to the signed URLs",
        ...jsonContent(createIncomingRequestResponseSchema),
      },
      ...errorResponses(
        "VALIDATION_FAILED",
        "CLIENT_PHONE_INVALID",
        "PHOTO_LIMIT_REACHED",
        "PHOTO_TYPE_NOT_ALLOWED",
        "PHOTO_TOO_LARGE",
        "NOT_FOUND",
        "RATE_LIMITED",
        "REQUESTS_LIMIT_REACHED",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Creates the public request route (no authentication).
 *
 * @param container - Dependencies (request repository, request photo storage, clock, the public switch).
 * @returns A sub-app serving POST /public/workshops/{slug}/requests.
 */
export function publicRequestRoutes(container: Container): OpenAPIHono<AppEnv> {
  return new OpenAPIHono<AppEnv>().openapi(postRouteDef(container), async (c) => {
    c.header("cache-control", "no-store");
    return c.json(
      await createIncomingRequest(container, c.req.valid("param").slug, c.req.valid("json")),
      HTTP_CREATED,
    );
  });
}
