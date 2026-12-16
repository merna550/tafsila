/** Workshop profile routes (FR-WS-16): read or create the profile, change it and read its computed stats. */
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  updateWorkshopProfileInputSchema,
  workshopProfileSchema,
  workshopStatsSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_OK } from "../openapi/status";
import { getWorkshopProfile, getWorkshopStats, updateWorkshopProfile } from "../services/workshop-profile";
import { jsonContent } from "./json-content";

/** Bearer security requirement shared by every route here. */
const SECURITY = [{ bearerAuth: [] }];

/**
 * Describes GET /workshop/profile.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const getRouteDef = (c: Container) =>
  createRoute({
    method: "get",
    path: "/workshop/profile",
    tags: ["workshop"],
    summary: "Read the workshop profile (created from the account name on the first read)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    responses: {
      [HTTP_OK]: { description: "The profile", ...jsonContent(workshopProfileSchema) },
      ...errorResponses("UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes PUT /workshop/profile.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const putRouteDef = (c: Container) =>
  createRoute({
    method: "put",
    path: "/workshop/profile",
    tags: ["workshop"],
    summary: "Change the workshop profile (the fields sent change, the others stay)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { body: { ...jsonContent(updateWorkshopProfileInputSchema), required: true } },
    responses: {
      [HTTP_OK]: { description: "The updated profile", ...jsonContent(workshopProfileSchema) },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "WORKSHOP_SLUG_INVALID",
        "WORKSHOP_SLUG_TAKEN",
        "WORKSHOP_SLUG_LOCKED",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes GET /workshop/profile/stats.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const statsRouteDef = (c: Container) =>
  createRoute({
    method: "get",
    path: "/workshop/profile/stats",
    tags: ["workshop"],
    summary:
      "Read the computed stats: delivered pieces, on-time percentage and clients (never stored or edited)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    responses: {
      [HTTP_OK]: { description: "The stats", ...jsonContent(workshopStatsSchema) },
      ...errorResponses("UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Creates the workshop profile routes behind requireAuth.
 *
 * @param container - Dependencies (token verifier, profile repositories).
 * @returns A sub-app serving the three routes.
 */
export function workshopProfileRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>()
    .openapi(getRouteDef(container), async (c) =>
      c.json(await getWorkshopProfile(container, c.get("auth")), HTTP_OK),
    )
    .openapi(putRouteDef(container), async (c) =>
      c.json(await updateWorkshopProfile(container, c.get("auth"), c.req.valid("json")), HTTP_OK),
    )
    .openapi(statsRouteDef(container), async (c) =>
      c.json(await getWorkshopStats(container, c.get("auth")), HTTP_OK),
    );
}
