/** Fitting photo routes: a front and a back photo per order, uploaded with signed URLs (FR-WS-21). */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  fitPhotoParamsSchema,
  fitPhotosResponseSchema,
  fitPhotoUploadInputSchema,
  fitPhotoUploadSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED, HTTP_NO_CONTENT, HTTP_OK } from "../openapi/status";
import { createFitPhotoUpload, deleteFitPhoto, listFitPhotos } from "../services/fit-photos";
import { jsonContent } from "./json-content";

/** Path parameter of the routes that address one order. */
const idParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000b1" }) });

/** Bearer security requirement shared by every route here. */
const SECURITY = [{ bearerAuth: [] }];

/**
 * Describes POST /orders/{id}/fit-photos.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const uploadRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/orders/{id}/fit-photos",
    tags: ["fitting"],
    summary: "Get a signed upload URL for the front or back fitting photo; a new photo replaces the old one",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams, body: { ...jsonContent(fitPhotoUploadInputSchema), required: true } },
    responses: {
      [HTTP_CREATED]: { description: "The signed upload", ...jsonContent(fitPhotoUploadSchema) },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "PHOTO_TOO_LARGE",
        "PHOTO_TYPE_NOT_ALLOWED",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes GET /orders/{id}/fit-photos.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const listRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/orders/{id}/fit-photos",
    tags: ["fitting"],
    summary: "List the fitting photos with signed read URLs (valid for 5 minutes)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams },
    responses: {
      [HTTP_OK]: { description: "The photos that exist", ...jsonContent(fitPhotosResponseSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes DELETE /orders/{id}/fit-photos/{slot}.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const deleteRoute = (c: Container) =>
  createRoute({
    method: "delete",
    path: "/orders/{id}/fit-photos/{slot}",
    tags: ["fitting"],
    summary: "Remove the front or back fitting photo",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams.extend(fitPhotoParamsSchema.shape) },
    responses: {
      [HTTP_NO_CONTENT]: { description: "Removed" },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "FIT_PHOTO_NOT_FOUND",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Creates the fitting photo routes behind requireAuth.
 *
 * @param container - Dependencies (token verifier, order and fit repositories, order photo storage).
 * @returns A sub-app serving the three photo routes.
 */
export function fitPhotoRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>()
    .openapi(uploadRoute(container), async (c) =>
      c.json(
        await createFitPhotoUpload(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_CREATED,
      ),
    )
    .openapi(listRoute(container), async (c) =>
      c.json(await listFitPhotos(container, c.get("auth"), c.req.valid("param").id), HTTP_OK),
    )
    .openapi(deleteRoute(container), async (c) => {
      const { id, slot } = c.req.valid("param");
      await deleteFitPhoto(container, c.get("auth"), id, slot);
      return c.body(null, HTTP_NO_CONTENT);
    });
}
