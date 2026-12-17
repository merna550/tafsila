/** Fitting routes: note corrections on an order, apply them as a new version, and the client's correction hints (FR-WS-21, FR-WS-22). */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  acceptHintParamsSchema,
  applyFitCorrectionsInputSchema,
  applyFitCorrectionsResultSchema,
  correctionHintsResponseSchema,
  fitCorrectionsResponseSchema,
  measurementSetSchema,
  replaceFitCorrectionsInputSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED, HTTP_OK } from "../openapi/status";
import {
  acceptCorrectionHint,
  applyFitCorrections,
  getCorrectionHints,
  getFitCorrections,
  replaceFitCorrections,
} from "../services/fit-corrections";
import { jsonContent } from "./json-content";

/** Path parameter of the routes that address one order. */
const orderParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000b1" }) });

/** Path parameter of the routes that address one client. */
const clientParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000a1" }) });

/** Bearer security requirement shared by every route here. */
const SECURITY = [{ bearerAuth: [] }];

/**
 * Describes GET /orders/{id}/fit-corrections.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const listRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/orders/{id}/fit-corrections",
    tags: ["fitting"],
    summary:
      "List the order's fit corrections with its linked pattern and what the pending ones would change (the engine runs, nothing is saved)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: orderParams },
    responses: {
      [HTTP_OK]: {
        description: "Corrections, pattern and preview",
        ...jsonContent(fitCorrectionsResponseSchema),
      },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes PUT /orders/{id}/fit-corrections.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const replaceRoute = (c: Container) =>
  createRoute({
    method: "put",
    path: "/orders/{id}/fit-corrections",
    tags: ["fitting"],
    summary:
      "Replace the pending corrections (applied ones stay as history); this only notes them, the pattern is not changed",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: {
      params: orderParams,
      body: { ...jsonContent(replaceFitCorrectionsInputSchema), required: true },
    },
    responses: {
      [HTTP_OK]: {
        description: "The corrections after the change",
        ...jsonContent(fitCorrectionsResponseSchema),
      },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes POST /orders/{id}/fit-corrections/apply.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const applyRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/orders/{id}/fit-corrections/apply",
    tags: ["fitting"],
    summary:
      "Apply the pending corrections: a new measurement set (old measurements plus the deltas) and a new version of the linked design. A refused pattern saves nothing",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: {
      params: orderParams,
      body: { ...jsonContent(applyFitCorrectionsInputSchema), required: true },
    },
    responses: {
      [HTTP_CREATED]: {
        description: "The set, the version and the pieces that changed",
        ...jsonContent(applyFitCorrectionsResultSchema),
      },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "FIT_NO_PATTERN",
        "FIT_NOTHING_TO_APPLY",
        "FIT_CORRECTIONS_CHANGED",
        "MEASUREMENTS_INVALID",
        "PATTERN_INVALID",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes GET /clients/{id}/correction-hints.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const hintsRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/clients/{id}/correction-hints",
    tags: ["fitting"],
    summary:
      "Measurements the client's last three corrected orders all moved the same way, with a suggested stored value",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: clientParams },
    responses: {
      [HTTP_OK]: {
        description: "The hints (empty until three orders agree)",
        ...jsonContent(correctionHintsResponseSchema),
      },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes POST /clients/{id}/correction-hints/{key}/accept.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const acceptRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/clients/{id}/correction-hints/{key}/accept",
    tags: ["fitting"],
    summary: "Save a hint's suggested value as the client's newest measurement set",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: clientParams.extend(acceptHintParamsSchema.shape) },
    responses: {
      [HTTP_CREATED]: { description: "The new measurement set", ...jsonContent(measurementSetSchema) },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "MEASUREMENTS_INVALID",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Creates the fitting routes behind requireAuth.
 *
 * @param container - Dependencies.
 * @returns A sub-app serving the five fitting routes.
 */
export function fitCorrectionRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>()
    .openapi(listRoute(container), async (c) =>
      c.json(await getFitCorrections(container, c.get("auth"), c.req.valid("param").id), HTTP_OK),
    )
    .openapi(replaceRoute(container), async (c) =>
      c.json(
        await replaceFitCorrections(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_OK,
      ),
    )
    .openapi(applyRoute(container), async (c) =>
      c.json(
        await applyFitCorrections(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_CREATED,
      ),
    )
    .openapi(hintsRoute(container), async (c) =>
      c.json(await getCorrectionHints(container, c.get("auth"), c.req.valid("param").id), HTTP_OK),
    )
    .openapi(acceptRoute(container), async (c) => {
      const { id, key } = c.req.valid("param");
      return c.json(await acceptCorrectionHint(container, c.get("auth"), id, key), HTTP_CREATED);
    });
}
