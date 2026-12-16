/** Order photo routes: signed upload URL, signed read URLs and delete for the signed-in user's orders (FR-WS-17). */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  orderPhotoParamsSchema,
  orderPhotosResponseSchema,
  orderPhotoUploadInputSchema,
  orderPhotoUploadSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED, HTTP_NO_CONTENT, HTTP_OK } from "../openapi/status";
import { createOrderPhotoUpload, deleteOrderPhoto, listOrderPhotos } from "../services/order-photos";
import { jsonContent } from "./json-content";

/** Path parameter of the routes that address one order. */
const idParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000b1" }) });

/** Bearer security requirement shared by every route here. */
const SECURITY = [{ bearerAuth: [] }];

/**
 * Describes POST /orders/{id}/photos.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const uploadRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/orders/{id}/photos",
    tags: ["orders"],
    summary:
      "Get a signed upload URL for one new photo (up to 6 per order); the path is recorded on the order",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams, body: { ...jsonContent(orderPhotoUploadInputSchema), required: true } },
    responses: {
      [HTTP_CREATED]: { description: "The signed upload", ...jsonContent(orderPhotoUploadSchema) },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "ORDER_PHOTO_LIMIT",
        "PHOTO_TOO_LARGE",
        "PHOTO_TYPE_NOT_ALLOWED",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes GET /orders/{id}/photos.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const listRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/orders/{id}/photos",
    tags: ["orders"],
    summary: "List the order's photos with signed read URLs (valid for 5 minutes)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams },
    responses: {
      [HTTP_OK]: { description: "The photos that exist", ...jsonContent(orderPhotosResponseSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes DELETE /orders/{id}/photos/{n}.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const deleteRoute = (c: Container) =>
  createRoute({
    method: "delete",
    path: "/orders/{id}/photos/{n}",
    tags: ["orders"],
    summary: "Remove the photo at position n (0-based); the photos after it move up one position",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams.extend(orderPhotoParamsSchema.shape) },
    responses: {
      [HTTP_NO_CONTENT]: { description: "Removed" },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "ORDER_PHOTO_NOT_FOUND",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Creates the order photo routes behind requireAuth.
 *
 * @param container - Dependencies (token verifier, order repository, order photo storage).
 * @returns A sub-app serving the three photo routes.
 */
export function orderPhotoRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>()
    .openapi(uploadRoute(container), async (c) =>
      c.json(
        await createOrderPhotoUpload(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_CREATED,
      ),
    )
    .openapi(listRoute(container), async (c) =>
      c.json(await listOrderPhotos(container, c.get("auth"), c.req.valid("param").id), HTTP_OK),
    )
    .openapi(deleteRoute(container), async (c) => {
      const { id, n } = c.req.valid("param");
      await deleteOrderPhoto(container, c.get("auth"), id, n);
      return c.body(null, HTTP_NO_CONTENT);
    });
}
