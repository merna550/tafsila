/** Report routes (FR-WS-12): preview, issue with a number, the previous reports and one report opened again. */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  createReportInputSchema,
  issuedReportSchema,
  listReportsQuerySchema,
  previewReportInputSchema,
  previewReportResponseSchema,
  reportPageSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED, HTTP_OK } from "../openapi/status";
import { getReport, issueReport, listReports, previewReport } from "../services/reports";
import { jsonContent } from "./json-content";

/** Path parameter of the routes that address one report. */
const reportParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000f1" }) });

/** Bearer security requirement shared by every route here. */
const SECURITY = [{ bearerAuth: [] }];

/** Errors the report routes can answer, besides the ones of a single route. */
const COMMON_ERRORS = ["UNAUTHENTICATED", "FORBIDDEN", "INTERNAL_ERROR"] as const;

/**
 * Describes POST /reports/preview.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const previewRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/reports/preview",
    tags: ["reports"],
    summary: "Show what a report would contain now; nothing is stored and no number is taken",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { body: { ...jsonContent(previewReportInputSchema), required: true } },
    responses: {
      [HTTP_OK]: { description: "The report data", ...jsonContent(previewReportResponseSchema) },
      ...errorResponses("VALIDATION_FAILED", "NOT_FOUND", ...COMMON_ERRORS),
    },
  });

/**
 * Describes POST /reports.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const createRouteDef = (c: Container) =>
  createRoute({
    method: "post",
    path: "/reports",
    tags: ["reports"],
    summary:
      "Issue a report: the same data as the preview plus a number YYYY/NNN per workshop and year, logged",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { body: { ...jsonContent(createReportInputSchema), required: true } },
    responses: {
      [HTTP_CREATED]: { description: "The issued report", ...jsonContent(issuedReportSchema) },
      ...errorResponses("VALIDATION_FAILED", "NOT_FOUND", ...COMMON_ERRORS),
    },
  });

/**
 * Describes GET /reports.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const listRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/reports",
    tags: ["reports"],
    summary: "Previous reports, newest first",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { query: listReportsQuerySchema },
    responses: {
      [HTTP_OK]: { description: "One page of issued reports", ...jsonContent(reportPageSchema) },
      ...errorResponses("VALIDATION_FAILED", ...COMMON_ERRORS),
    },
  });

/**
 * Describes GET /reports/{id}.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const getRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/reports/{id}",
    tags: ["reports"],
    summary: "Open an issued report again: its number, period and options are fixed, the data is today's",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: reportParams },
    responses: {
      [HTTP_OK]: {
        description: "The report regenerated from today's data",
        ...jsonContent(issuedReportSchema),
      },
      ...errorResponses("VALIDATION_FAILED", "NOT_FOUND", "REPORT_NOT_FOUND", ...COMMON_ERRORS),
    },
  });

/**
 * Creates the report routes behind requireAuth. `/reports/preview` is declared before `/reports/{id}`.
 *
 * @param container - Dependencies.
 * @returns A sub-app serving the four report routes.
 */
export function reportRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>()
    .openapi(previewRoute(container), async (c) =>
      c.json(await previewReport(container, c.get("auth"), c.req.valid("json")), HTTP_OK),
    )
    .openapi(createRouteDef(container), async (c) =>
      c.json(await issueReport(container, c.get("auth"), c.req.valid("json")), HTTP_CREATED),
    )
    .openapi(listRoute(container), async (c) =>
      c.json(await listReports(container, c.get("auth"), c.req.valid("query")), HTTP_OK),
    )
    .openapi(getRoute(container), async (c) =>
      c.json(await getReport(container, c.get("auth"), c.req.valid("param").id), HTTP_OK),
    );
}
