/** Public workshop route (FR-WS-18): the card a workshop shares with its request link. No account, rate limited. */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { MAX_SLUG_INPUT, publicWorkshopSchema } from "@tafsila/schemas";
import type { Container } from "../container";
import { ipRateLimit } from "../middleware/rate-limit";
import type { AppEnv } from "../middleware/request-id";
import { errorResponses } from "../openapi/responses";
import { HTTP_OK } from "../openapi/status";
import { getPublicWorkshop } from "../services/workshop-profile";
import { jsonContent } from "./json-content";

/** Requests one address may send per minute (NFR-04). */
const PUBLIC_LIMIT_PER_MINUTE = 30;
/** One minute in milliseconds. */
const MINUTE_MS = 60_000;

/** Path parameter: the workshop's link name. */
const slugParams = z.object({ slug: z.string().max(MAX_SLUG_INPUT).meta({ example: "pro-workshop" }) });

/**
 * Describes GET /public/workshops/{slug}.
 *
 * @param c - Dependencies (clock for the limiter).
 * @returns The route definition.
 */
const getRouteDef = (c: Container) =>
  createRoute({
    method: "get",
    path: "/public/workshops/{slug}",
    tags: ["workshop"],
    summary: "Read a workshop's public card (no account; 404 when its request link is off)",
    middleware: [
      ipRateLimit({
        limit: PUBLIC_LIMIT_PER_MINUTE,
        windowMs: MINUTE_MS,
        now: () => c.clock.now().getTime(),
      }),
    ] as const,
    request: { params: slugParams },
    responses: {
      [HTTP_OK]: { description: "The public card", ...jsonContent(publicWorkshopSchema) },
      ...errorResponses("NOT_FOUND", "RATE_LIMITED", "INTERNAL_ERROR"),
    },
  });

/**
 * Creates the public workshop route (no authentication).
 *
 * @param container - Dependencies (profile repository, clock).
 * @returns A sub-app serving GET /public/workshops/{slug}.
 */
export function publicWorkshopRoutes(container: Container): OpenAPIHono<AppEnv> {
  return new OpenAPIHono<AppEnv>().openapi(getRouteDef(container), async (c) => {
    const card = await getPublicWorkshop(container, c.req.valid("param").slug);
    // The card holds signed photo URLs that expire in 5 minutes, so no cache may keep it.
    c.header("Cache-Control", "no-store");
    return c.json(card, HTTP_OK);
  });
}
