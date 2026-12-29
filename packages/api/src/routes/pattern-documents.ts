/** Pattern document routes: the editor's documents, their autosave and versions; another workshop's document answers 404 (FR-EDIT-04). */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  createPatternDocumentInputSchema,
  documentRevisionInputSchema,
  listPatternDocumentsQuerySchema,
  patternDocumentDetailSchema,
  patternDocumentPageSchema,
  patternDocumentVersionDetailSchema,
  patternDocumentVersionListSchema,
  patternDocumentVersionSchema,
  savePatternDocumentInputSchema,
  savePatternDocumentResultSchema,
} from "@tafsila/schemas";
import type { MiddlewareHandler } from "hono";
import type { Container } from "../container";
import type { ErrorCode } from "../domain/errors";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { bodyLimit } from "../middleware/body-limit";
import { rateLimit } from "../middleware/rate-limit";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED, HTTP_NO_CONTENT, HTTP_OK } from "../openapi/status";
import {
  deletePatternDocumentVersion,
  getPatternDocumentVersion,
  keepPatternDocumentVersion,
  listPatternDocumentVersions,
  restorePatternDocumentVersion,
} from "../services/pattern-document-versions";
import {
  createPatternDocument,
  deletePatternDocument,
  getPatternDocument,
  listPatternDocuments,
  savePatternDocument,
} from "../services/pattern-documents";
import { jsonContent } from "./json-content";

/** Largest request with a document: 13 times our largest pattern. */
export const MAX_DOCUMENT_BYTES = 1_000_000;
/** Writes a user may make per minute: one autosave a second, and new documents. */
export const SAVES_PER_MINUTE = 60;
export const CREATIONS_PER_MINUTE = 10;
/** One minute in ms. */
const MINUTE_MS = 60_000;

/** Path parameter of the routes that address one document. */
const documentParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000e1" }) });
/** Path parameters of the routes that address one version of a document. */
const versionParams = documentParams.extend({
  versionId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000e2" }),
});

/** OpenAPI tag, security and base path shared by every route here. */
const TAGS = ["pattern-documents"];
const SECURITY = [{ bearerAuth: [] }];
const DOCUMENT_PATH = "/pattern-documents/{id}";
const VERSIONS_PATH = `${DOCUMENT_PATH}/versions`;
const VERSION_PATH = `${VERSIONS_PATH}/{versionId}`;

/** Errors of every route that addresses a document. */
const COMMON_ERRORS = [
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "NOT_FOUND",
  "INTERNAL_ERROR",
] as const satisfies readonly ErrorCode[];
/** Errors of the routes that check a document. */
const DOCUMENT_ERRORS = [
  "PATTERN_DOCUMENT_INVALID",
  "PATTERN_DOCUMENT_TOO_NEW",
] as const satisfies readonly ErrorCode[];

/** The middleware of this file, built once so the write routes share one bucket per user. */
interface Guards {
  /** Verifies the token. */
  readonly auth: MiddlewareHandler<AuthedEnv>;
  /** Limits new documents. */
  readonly creations: MiddlewareHandler<AuthedEnv>;
  /** Limits saves, kept versions and restores together. */
  readonly saves: MiddlewareHandler<AuthedEnv>;
  /** Limits the size of a request with a document. */
  readonly size: MiddlewareHandler;
}

/**
 * Describes POST /pattern-documents.
 *
 * @param g - Middleware.
 * @returns The route definition.
 */
const createDocumentRoute = (g: Guards) =>
  createRoute({
    method: "post",
    path: "/pattern-documents",
    tags: TAGS,
    summary:
      "Make a document from a saved pattern version (versionId), a drawing (document) or a copy (copyOf)",
    security: SECURITY,
    middleware: [g.auth, g.creations, g.size] as const,
    request: { body: { ...jsonContent(createPatternDocumentInputSchema), required: true } },
    responses: {
      [HTTP_CREATED]: {
        description: "The document at revision 1; version 1 (start) holds the same state",
        ...jsonContent(patternDocumentDetailSchema),
      },
      ...errorResponses(
        ...COMMON_ERRORS,
        ...DOCUMENT_ERRORS,
        "PATTERN_INVALID",
        "PATTERN_DOCUMENT_ORIGIN_LOCKED",
        "PATTERN_DOCUMENT_TOO_LARGE",
        "RATE_LIMITED",
      ),
    },
  });

/**
 * Describes GET /pattern-documents.
 *
 * @param g - Middleware.
 * @returns The route definition.
 */
const listDocumentsRoute = (g: Guards) =>
  createRoute({
    method: "get",
    path: "/pattern-documents",
    tags: TAGS,
    summary: "List documents without their content, last changed first",
    security: SECURITY,
    middleware: [g.auth] as const,
    request: { query: listPatternDocumentsQuerySchema },
    responses: {
      [HTTP_OK]: { description: "One page of documents", ...jsonContent(patternDocumentPageSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes GET /pattern-documents/{id}.
 *
 * @param g - Middleware.
 * @returns The route definition.
 */
const getDocumentRoute = (g: Guards) =>
  createRoute({
    method: "get",
    path: DOCUMENT_PATH,
    tags: TAGS,
    summary: "Read a document in the current format version",
    security: SECURITY,
    middleware: [g.auth] as const,
    request: { params: documentParams },
    responses: {
      [HTTP_OK]: {
        description: "The document and its revision",
        ...jsonContent(patternDocumentDetailSchema),
      },
      ...errorResponses(...COMMON_ERRORS, ...DOCUMENT_ERRORS),
    },
  });

/**
 * Describes DELETE /pattern-documents/{id}.
 *
 * @param g - Middleware.
 * @returns The route definition.
 */
const deleteDocumentRoute = (g: Guards) =>
  createRoute({
    method: "delete",
    path: DOCUMENT_PATH,
    tags: TAGS,
    summary: "Delete a document with its versions",
    security: SECURITY,
    middleware: [g.auth] as const,
    request: { params: documentParams },
    responses: { [HTTP_NO_CONTENT]: { description: "Deleted" }, ...errorResponses(...COMMON_ERRORS) },
  });

/**
 * Describes PUT /pattern-documents/{id}.
 *
 * @param g - Middleware.
 * @returns The route definition.
 */
const saveDocumentRoute = (g: Guards) =>
  createRoute({
    method: "put",
    path: DOCUMENT_PATH,
    tags: TAGS,
    summary: "Autosave: replace the working copy if baseRevision is current (409 otherwise)",
    security: SECURITY,
    middleware: [g.auth, g.saves, g.size] as const,
    request: {
      params: documentParams,
      body: { ...jsonContent(savePatternDocumentInputSchema), required: true },
    },
    responses: {
      [HTTP_OK]: {
        description: "Saved, or the stored document was already equal to the sent one",
        ...jsonContent(savePatternDocumentResultSchema),
      },
      ...errorResponses(
        ...COMMON_ERRORS,
        ...DOCUMENT_ERRORS,
        "PATTERN_DOCUMENT_ORIGIN_LOCKED",
        "PATTERN_DOCUMENT_TOO_LARGE",
        "PATTERN_DOCUMENT_CONFLICT",
        "RATE_LIMITED",
      ),
    },
  });

/**
 * Describes GET /pattern-documents/{id}/versions.
 *
 * @param g - Middleware.
 * @returns The route definition.
 */
const listVersionsRoute = (g: Guards) =>
  createRoute({
    method: "get",
    path: VERSIONS_PATH,
    tags: TAGS,
    summary: "List the versions of a document, newest first",
    security: SECURITY,
    middleware: [g.auth] as const,
    request: { params: documentParams },
    responses: {
      [HTTP_OK]: { description: "The versions", ...jsonContent(patternDocumentVersionListSchema) },
      ...errorResponses(...COMMON_ERRORS),
    },
  });

/**
 * Describes POST /pattern-documents/{id}/versions.
 *
 * @param g - Middleware.
 * @returns The route definition.
 */
const keepVersionRoute = (g: Guards) =>
  createRoute({
    method: "post",
    path: VERSIONS_PATH,
    tags: TAGS,
    summary: "Keep the stored state as a manual version (at most 50)",
    security: SECURITY,
    middleware: [g.auth, g.saves] as const,
    request: {
      params: documentParams,
      body: { ...jsonContent(documentRevisionInputSchema), required: true },
    },
    responses: {
      [HTTP_CREATED]: {
        description: "The version; the newest one is returned again when it already holds this state",
        ...jsonContent(patternDocumentVersionSchema),
      },
      ...errorResponses(
        ...COMMON_ERRORS,
        "PATTERN_DOCUMENT_VERSION_LIMIT",
        "PATTERN_DOCUMENT_CONFLICT",
        "RATE_LIMITED",
      ),
    },
  });

/**
 * Describes GET /pattern-documents/{id}/versions/{versionId}.
 *
 * @param g - Middleware.
 * @returns The route definition.
 */
const getVersionRoute = (g: Guards) =>
  createRoute({
    method: "get",
    path: VERSION_PATH,
    tags: TAGS,
    summary: "Read one version with its document",
    security: SECURITY,
    middleware: [g.auth] as const,
    request: { params: versionParams },
    responses: {
      [HTTP_OK]: { description: "The version", ...jsonContent(patternDocumentVersionDetailSchema) },
      ...errorResponses(...COMMON_ERRORS, ...DOCUMENT_ERRORS),
    },
  });

/**
 * Describes DELETE /pattern-documents/{id}/versions/{versionId}.
 *
 * @param g - Middleware.
 * @returns The route definition.
 */
const deleteVersionRoute = (g: Guards) =>
  createRoute({
    method: "delete",
    path: VERSION_PATH,
    tags: TAGS,
    summary: "Delete one version, never the first",
    security: SECURITY,
    middleware: [g.auth] as const,
    request: { params: versionParams },
    responses: {
      [HTTP_NO_CONTENT]: { description: "Deleted" },
      ...errorResponses(...COMMON_ERRORS, "PATTERN_DOCUMENT_START_LOCKED"),
    },
  });

/**
 * Describes POST /pattern-documents/{id}/versions/{versionId}/restore.
 *
 * @param g - Middleware.
 * @returns The route definition.
 */
const restoreVersionRoute = (g: Guards) =>
  createRoute({
    method: "post",
    path: `${VERSION_PATH}/restore`,
    tags: TAGS,
    summary: "Make a version the working copy again; the current state is kept first",
    security: SECURITY,
    middleware: [g.auth, g.saves] as const,
    request: {
      params: versionParams,
      body: { ...jsonContent(documentRevisionInputSchema), required: true },
    },
    responses: {
      [HTTP_OK]: {
        description: "The document after the restore",
        ...jsonContent(patternDocumentDetailSchema),
      },
      ...errorResponses(...COMMON_ERRORS, ...DOCUMENT_ERRORS, "PATTERN_DOCUMENT_CONFLICT", "RATE_LIMITED"),
    },
  });

/**
 * Creates the pattern document routes behind requireAuth.
 *
 * @param c - Dependencies (token verifier, repositories, clock).
 * @returns A sub-app serving the document and version routes.
 */
export function patternDocumentRoutes(c: Container): OpenAPIHono<AuthedEnv> {
  const g: Guards = {
    auth: requireAuth(c.tokenVerifier),
    creations: rateLimit({ limit: CREATIONS_PER_MINUTE, windowMs: MINUTE_MS }),
    saves: rateLimit({ limit: SAVES_PER_MINUTE, windowMs: MINUTE_MS }),
    size: bodyLimit(MAX_DOCUMENT_BYTES, "PATTERN_DOCUMENT_TOO_LARGE"),
  };
  return new OpenAPIHono<AuthedEnv>()
    .openapi(createDocumentRoute(g), async (r) =>
      r.json(await createPatternDocument(c, r.get("auth"), r.req.valid("json")), HTTP_CREATED),
    )
    .openapi(listDocumentsRoute(g), async (r) =>
      r.json(await listPatternDocuments(c, r.get("auth"), r.req.valid("query")), HTTP_OK),
    )
    .openapi(getDocumentRoute(g), async (r) =>
      r.json(await getPatternDocument(c, r.get("auth"), r.req.valid("param").id), HTTP_OK),
    )
    .openapi(deleteDocumentRoute(g), async (r) => {
      await deletePatternDocument(c, r.get("auth"), r.req.valid("param").id);
      return r.body(null, HTTP_NO_CONTENT);
    })
    .openapi(saveDocumentRoute(g), async (r) =>
      r.json(
        await savePatternDocument(c, r.get("auth"), r.req.valid("param").id, r.req.valid("json")),
        HTTP_OK,
      ),
    )
    .openapi(listVersionsRoute(g), async (r) =>
      r.json(
        { items: await listPatternDocumentVersions(c, r.get("auth"), r.req.valid("param").id) },
        HTTP_OK,
      ),
    )
    .openapi(keepVersionRoute(g), async (r) =>
      r.json(
        await keepPatternDocumentVersion(c, r.get("auth"), r.req.valid("param").id, r.req.valid("json")),
        HTTP_CREATED,
      ),
    )
    .openapi(getVersionRoute(g), async (r) =>
      r.json(await getPatternDocumentVersion(c, r.get("auth"), r.req.valid("param")), HTTP_OK),
    )
    .openapi(deleteVersionRoute(g), async (r) => {
      await deletePatternDocumentVersion(c, r.get("auth"), r.req.valid("param"));
      return r.body(null, HTTP_NO_CONTENT);
    })
    .openapi(restoreVersionRoute(g), async (r) =>
      r.json(
        await restorePatternDocumentVersion(c, r.get("auth"), r.req.valid("param"), r.req.valid("json")),
        HTTP_OK,
      ),
    );
}
