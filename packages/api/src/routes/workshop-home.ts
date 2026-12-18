/** Workshop home route (FR-WS-10): one read for the morning screen. */
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { workshopHomeSchema } from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_OK } from "../openapi/status";
import { workshopHome } from "../services/workshop-home";
import { jsonContent } from "./json-content";

/**
 * Describes GET /workshop/home.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const homeRouteDef = (c: Container) =>
  createRoute({
    method: "get",
    path: "/workshop/home",
    tags: ["workshop"],
    summary: "Money this month, owed, orders per stage, today's appointments and late payments",
    security: [{ bearerAuth: [] }],
    middleware: [requireAuth(c.tokenVerifier)] as const,
    responses: {
      [HTTP_OK]: { description: "The home numbers", ...jsonContent(workshopHomeSchema) },
      ...errorResponses("UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Creates the workshop home route behind requireAuth.
 *
 * @param container - Dependencies (token verifier, repositories, clock).
 * @returns A sub-app serving GET /workshop/home.
 */
export function workshopHomeRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>().openapi(homeRouteDef(container), async (c) =>
    c.json(await workshopHome(container, c.get("auth")), HTTP_OK),
  );
}
