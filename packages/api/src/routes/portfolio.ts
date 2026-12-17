/** Portfolio routes (FR-WS-17): the workshop's chosen photos, the delivered orders' photos to pick from, add, remove and reorder. */
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  addPortfolioItemInputSchema,
  portfolioCandidatesResponseSchema,
  portfolioItemParamsSchema,
  portfolioItemSchema,
  portfolioResponseSchema,
  portfolioUploadInputSchema,
  portfolioUploadSchema,
  reorderPortfolioInputSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED, HTTP_NO_CONTENT, HTTP_OK } from "../openapi/status";
import {
  addPortfolioItem,
  createPortfolioUpload,
  listPortfolio,
  listPortfolioCandidates,
  removePortfolioItem,
  reorderPortfolio,
} from "../services/portfolio";
import { jsonContent } from "./json-content";

/** Bearer security requirement shared by every route here. */
const SECURITY = [{ bearerAuth: [] }];

/**
 * Describes GET /workshop/portfolio.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const listRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/workshop/portfolio",
    tags: ["workshop"],
    summary: "List the portfolio photos with signed read URLs (valid for 5 minutes)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    responses: {
      [HTTP_OK]: { description: "The items in order", ...jsonContent(portfolioResponseSchema) },
      ...errorResponses("UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes GET /workshop/portfolio/candidates.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const candidatesRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/workshop/portfolio/candidates",
    tags: ["workshop"],
    summary: "List the delivered orders' photos to pick from (order title and photos only, never the client)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    responses: {
      [HTTP_OK]: {
        description: "Delivered orders with photos",
        ...jsonContent(portfolioCandidatesResponseSchema),
      },
      ...errorResponses("UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes POST /workshop/portfolio.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const addRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/workshop/portfolio",
    tags: ["workshop"],
    summary:
      "Add a photo of a delivered order or an uploaded one (up to 24); the owner must confirm no face shows or the client agreed",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { body: { ...jsonContent(addPortfolioItemInputSchema), required: true } },
    responses: {
      [HTTP_CREATED]: { description: "The new item", ...jsonContent(portfolioItemSchema) },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "ORDER_PHOTO_NOT_FOUND",
        "PHOTO_NOT_FOUND",
        "PORTFOLIO_LIMIT",
        "PORTFOLIO_DUPLICATE",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes POST /workshop/portfolio/upload-url.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const uploadRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/workshop/portfolio/upload-url",
    tags: ["workshop"],
    summary: "Get a signed upload URL for one new portfolio photo; add the item after the file is uploaded",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { body: { ...jsonContent(portfolioUploadInputSchema), required: true } },
    responses: {
      [HTTP_CREATED]: { description: "The signed upload", ...jsonContent(portfolioUploadSchema) },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "PHOTO_TOO_LARGE",
        "PHOTO_TYPE_NOT_ALLOWED",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes PUT /workshop/portfolio/order.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const reorderRoute = (c: Container) =>
  createRoute({
    method: "put",
    path: "/workshop/portfolio/order",
    tags: ["workshop"],
    summary: "Set the order of the portfolio: every item id once, in the new order",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { body: { ...jsonContent(reorderPortfolioInputSchema), required: true } },
    responses: {
      [HTTP_OK]: { description: "The items in the new order", ...jsonContent(portfolioResponseSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes DELETE /workshop/portfolio/{id}.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const deleteRoute = (c: Container) =>
  createRoute({
    method: "delete",
    path: "/workshop/portfolio/{id}",
    tags: ["workshop"],
    summary: "Remove one portfolio item (an uploaded photo is deleted; an order's photo stays on its order)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: portfolioItemParamsSchema },
    responses: {
      [HTTP_NO_CONTENT]: { description: "Removed" },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Creates the portfolio routes behind requireAuth. `/order` and `/candidates` are registered before `/{id}`.
 *
 * @param container - Dependencies (token verifier, portfolio and order repositories, photo storage).
 * @returns A sub-app serving the six routes.
 */
export function portfolioRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  const deps = { ...container, newId: () => crypto.randomUUID() };
  return new OpenAPIHono<AuthedEnv>()
    .openapi(listRoute(container), async (c) => c.json(await listPortfolio(deps, c.get("auth")), HTTP_OK))
    .openapi(candidatesRoute(container), async (c) =>
      c.json(await listPortfolioCandidates(deps, c.get("auth")), HTTP_OK),
    )
    .openapi(addRoute(container), async (c) =>
      c.json(await addPortfolioItem(deps, c.get("auth"), c.req.valid("json")), HTTP_CREATED),
    )
    .openapi(uploadRoute(container), async (c) =>
      c.json(await createPortfolioUpload(deps, c.get("auth"), c.req.valid("json")), HTTP_CREATED),
    )
    .openapi(reorderRoute(container), async (c) => {
      await reorderPortfolio(deps, c.get("auth"), c.req.valid("json").ids);
      return c.json(await listPortfolio(deps, c.get("auth")), HTTP_OK);
    })
    .openapi(deleteRoute(container), async (c) => {
      await removePortfolioItem(deps, c.get("auth"), c.req.valid("param").id);
      return c.body(null, HTTP_NO_CONTENT);
    });
}
