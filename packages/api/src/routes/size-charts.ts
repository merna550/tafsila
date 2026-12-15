/** Size chart routes: the default chart the measurement form starts from (FR-MEAS-01) and the workshop's own charts with grading and CSV (FR-WS-14, FR-WS-15). */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  createSizeChartInputSchema,
  gradeSizeChartInputSchema,
  sizeChartResponseSchema,
  updateWorkshopSizeChartInputSchema,
  workshopSizeChartListSchema,
  workshopSizeChartResultSchema,
  workshopSizeChartSchema,
} from "@tafsila/schemas";
import type { Container } from "../container";
import { requireAuth, type AuthedEnv } from "../middleware/auth";
import { errorResponses } from "../openapi/responses";
import { HTTP_CREATED, HTTP_NO_CONTENT, HTTP_OK } from "../openapi/status";
import { getDefaultSizeChart } from "../services/get-default-size-chart";
import {
  createSizeChart,
  deleteSizeChart,
  exportSizeChart,
  getSizeChart,
  gradeSizeChart,
  listSizeCharts,
  replaceSizeChart,
} from "../services/workshop-size-charts";
import { jsonContent } from "./json-content";

/** Path parameter shared by the routes that address one chart. */
const idParams = z.object({ id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000d1" }) });

/** Example body of PUT /size-charts/{id} (one size; written out so the Postman collection is the same on every run). */
const UPDATE_EXAMPLE = {
  name: "عبايات المصنع",
  labelling: "letters",
  baseSize: "M",
  sizeOrder: ["M"],
  sizes: {
    M: {
      unit: "mm",
      height: 1600,
      bust: 960,
      highBust: 910,
      underBust: 800,
      waist: 780,
      hip: 1040,
      hipDepth: 205,
      neck: 365,
      shoulderWidth: 385,
      backLength: 395,
      frontLength: 435,
      bustPointDistance: 190,
      bustHeight: 250,
      armLength: 575,
      upperArm: 295,
      wrist: 160,
      waistToKnee: 570,
      waistToFloor: 1000,
    },
  },
};

/** Radix of the percent-encoding digits. */
const HEX_RADIX = 16;

/** Bearer security requirement shared by every route here. */
const SECURITY = [{ bearerAuth: [] }];

/**
 * Encodes a file name for `filename*=UTF-8''...` (percent-encoding that also covers the characters `encodeURIComponent` leaves).
 *
 * @param name - File name.
 * @returns The encoded name.
 */
function encodeRfc5987(name: string): string {
  return encodeURIComponent(name).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(HEX_RADIX).toUpperCase()}`,
  );
}

/**
 * Describes GET /size-charts/default.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const defaultRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/size-charts/default",
    tags: ["size-charts"],
    summary: "Read the default size chart (every size, measurements in millimetres)",
    security: [{ bearerAuth: [] }],
    middleware: [requireAuth(c.tokenVerifier)] as const,
    responses: {
      [HTTP_OK]: { description: "The default chart", ...jsonContent(sizeChartResponseSchema) },
      ...errorResponses("UNAUTHENTICATED", "SIZE_CHART_NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes GET /size-charts.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const listRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/size-charts",
    tags: ["size-charts"],
    summary: "List the standard chart and the workshop's own charts",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    responses: {
      [HTTP_OK]: { description: "The charts, standard first", ...jsonContent(workshopSizeChartListSchema) },
      ...errorResponses("UNAUTHENTICATED", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes POST /size-charts.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const createChartRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/size-charts",
    tags: ["size-charts"],
    summary: "Create a chart from the standard chart, a copy of another chart or a CSV file",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { body: { ...jsonContent(createSizeChartInputSchema), required: true } },
    responses: {
      [HTTP_CREATED]: {
        description: "The new chart and its warnings",
        ...jsonContent(workshopSizeChartResultSchema),
      },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "NOT_FOUND",
        "SIZE_CHART_NOT_FOUND",
        "SIZE_CHART_INVALID",
        "SIZE_CHART_CSV_INVALID",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes GET /size-charts/{id}.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const getRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/size-charts/{id}",
    tags: ["size-charts"],
    summary: "Read one chart (the standard chart or one of the workshop's own)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams },
    responses: {
      [HTTP_OK]: { description: "The chart", ...jsonContent(workshopSizeChartSchema) },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes PUT /size-charts/{id}.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const putRoute = (c: Container) =>
  createRoute({
    method: "put",
    path: "/size-charts/{id}",
    tags: ["size-charts"],
    summary: "Replace one of the workshop's charts; cells that changed are remembered as edited",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: {
      params: idParams,
      body: { ...jsonContent(updateWorkshopSizeChartInputSchema, UPDATE_EXAMPLE), required: true },
    },
    responses: {
      [HTTP_OK]: {
        description: "The saved chart and its warnings",
        ...jsonContent(workshopSizeChartResultSchema),
      },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "FORBIDDEN",
        "NOT_FOUND",
        "SIZE_CHART_INVALID",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes DELETE /size-charts/{id}.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const deleteRoute = (c: Container) =>
  createRoute({
    method: "delete",
    path: "/size-charts/{id}",
    tags: ["size-charts"],
    summary: "Delete one of the workshop's charts",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams },
    responses: {
      [HTTP_NO_CONTENT]: { description: "Deleted" },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Describes POST /size-charts/{id}/grade.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const gradeRoute = (c: Container) =>
  createRoute({
    method: "post",
    path: "/size-charts/{id}/grade",
    tags: ["size-charts"],
    summary: "Fill every size from the base size with a step per measurement (preview, or save with apply)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams, body: { ...jsonContent(gradeSizeChartInputSchema), required: true } },
    responses: {
      [HTTP_OK]: {
        description: "The graded chart and its warnings",
        ...jsonContent(workshopSizeChartResultSchema),
      },
      ...errorResponses(
        "VALIDATION_FAILED",
        "UNAUTHENTICATED",
        "FORBIDDEN",
        "NOT_FOUND",
        "SIZE_CHART_INVALID",
        "INTERNAL_ERROR",
      ),
    },
  });

/**
 * Describes GET /size-charts/{id}/export.
 *
 * @param c - Dependencies (token verifier).
 * @returns The route definition.
 */
const exportRoute = (c: Container) =>
  createRoute({
    method: "get",
    path: "/size-charts/{id}/export",
    tags: ["size-charts"],
    summary: "Download a chart as CSV (centimetres, UTF-8 with a byte order mark so Excel shows Arabic)",
    security: SECURITY,
    middleware: [requireAuth(c.tokenVerifier)] as const,
    request: { params: idParams },
    responses: {
      [HTTP_OK]: {
        description: "The CSV file",
        content: {
          "text/csv": { schema: z.string().meta({ example: "measurement,S,M\r\nbust,84,92\r\n" }) },
        },
      },
      ...errorResponses("VALIDATION_FAILED", "UNAUTHENTICATED", "NOT_FOUND", "INTERNAL_ERROR"),
    },
  });

/**
 * Creates the /size-charts routes behind requireAuth.
 *
 * @param container - Dependencies (token verifier, size chart repository).
 * @returns A sub-app serving the default chart and the workshop chart routes (`/default` first, so `{id}` never catches it).
 */
export function sizeChartRoutes(container: Container): OpenAPIHono<AuthedEnv> {
  return new OpenAPIHono<AuthedEnv>()
    .openapi(defaultRoute(container), async (c) =>
      c.json(await getDefaultSizeChart(container, c.get("auth")), HTTP_OK),
    )
    .openapi(listRoute(container), async (c) =>
      c.json(await listSizeCharts(container, c.get("auth")), HTTP_OK),
    )
    .openapi(createChartRoute(container), async (c) =>
      c.json(await createSizeChart(container, c.get("auth"), c.req.valid("json")), HTTP_CREATED),
    )
    .openapi(getRoute(container), async (c) =>
      c.json(await getSizeChart(container, c.get("auth"), c.req.valid("param").id), HTTP_OK),
    )
    .openapi(putRoute(container), async (c) =>
      c.json(
        await replaceSizeChart(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_OK,
      ),
    )
    .openapi(deleteRoute(container), async (c) => {
      await deleteSizeChart(container, c.get("auth"), c.req.valid("param").id);
      return c.body(null, HTTP_NO_CONTENT);
    })
    .openapi(gradeRoute(container), async (c) =>
      c.json(
        await gradeSizeChart(container, c.get("auth"), c.req.valid("param").id, c.req.valid("json")),
        HTTP_OK,
      ),
    )
    .openapi(exportRoute(container), async (c) => {
      const file = await exportSizeChart(container, c.get("auth"), c.req.valid("param").id);
      return c.text(file.csv, HTTP_OK, {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="size-chart.csv"; filename*=UTF-8''${encodeRfc5987(file.filename)}`,
      });
    });
}
