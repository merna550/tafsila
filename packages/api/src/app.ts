/** Builds the Tafsila HTTP API (Hono). Mounted by Next.js at /api today; can run standalone later (ADR-005). */
import { OpenAPIHono } from "@hono/zod-openapi";
import { createContainer, type Container } from "./container";
import { NotFoundError, ValidationError } from "./domain/errors";
import { createErrorHandler } from "./middleware/error-handler";
import { requestId, type AppEnv } from "./middleware/request-id";
import { adminRoutes } from "./routes/admin";
import { adminFabricRoutes } from "./routes/admin-fabrics";
import { fabricRoutes } from "./routes/fabrics";
import { accountRoutes } from "./routes/account";
import { clientRoutes } from "./routes/clients";
import { publicRequestRoutes } from "./routes/public-requests";
import { publicApprovalRoutes } from "./routes/public-approvals";
import { orderApprovalRoutes } from "./routes/order-approvals";
import { publicWorkshopRoutes } from "./routes/public-workshops";
import { portfolioRoutes } from "./routes/portfolio";
import { workshopProfileRoutes } from "./routes/workshop-profile";
import { orderPaymentReportRoutes } from "./routes/order-payment-reports";
import { workshopHomeRoutes } from "./routes/workshop-home";
import { orderPaymentRoutes } from "./routes/order-payments";
import { reportRoutes } from "./routes/reports";
import { stockRoutes } from "./routes/stock";
import { orderRoutes } from "./routes/orders";
import { orderQuoteRoutes } from "./routes/order-quotes";
import { fitCorrectionRoutes } from "./routes/fit-corrections";
import { fitPhotoRoutes } from "./routes/fit-photos";
import { orderPhotoRoutes } from "./routes/order-photos";
import { incomingRequestRoutes } from "./routes/incoming-requests";
import { designAnalysisRoutes } from "./routes/design-analysis";
import { designChatRoutes } from "./routes/design-chat";
import { designPhotoRoutes } from "./routes/design-photos";
import { inngestRoutes } from "./routes/inngest";
import { designRoutes } from "./routes/designs";
import { patternVersionRoutes } from "./routes/pattern-versions";
import { patternDocumentRoutes } from "./routes/pattern-documents";
import { measurementRoutes } from "./routes/measurements";
import { sizeChartRoutes } from "./routes/size-charts";
import { debugRoutes } from "./routes/debug";
import { OPENAPI_DOCUMENT_CONFIG } from "./openapi/document-config";
import { docsRoutes } from "./routes/docs";
import { healthRoutes } from "./routes/health";
import { meRoutes } from "./routes/me";
import { billingRoutes } from "./routes/billing";
import { phoneRoutes } from "./routes/phone";
import { profileRoutes } from "./routes/profile";

/** Name of the bearer security scheme used by protected routes in the OpenAPI document. */
export const BEARER_SCHEME = "bearerAuth";

/**
 * Creates the API application with all routes and the shared error handling.
 *
 * @param container - Dependencies; defaults to the real adapters for this environment.
 * @returns The OpenAPI-aware Hono app with base path /api.
 */
export function createApp(container: Container = createContainer()): OpenAPIHono<AppEnv> {
  const app = new OpenAPIHono<AppEnv>({
    defaultHook: (result) => {
      if (result.success) return;
      const fields: Record<string, string> = {};
      for (const issue of result.error.issues) fields[issue.path.join(".") || "body"] = issue.message;
      throw new ValidationError(fields);
    },
  }).basePath("/api");
  app.openAPIRegistry.registerComponent("securitySchemes", BEARER_SCHEME, {
    type: "http",
    scheme: "bearer",
    bearerFormat: "JWT",
  });
  app.use(requestId());
  app.route("/", healthRoutes(container));
  app.route("/", meRoutes(container));
  app.route("/", clientRoutes(container));
  // Static paths such as /orders/loss-list must be mounted before /orders/{id}, or the id route answers first with 400.
  app.route("/", orderQuoteRoutes(container));
  app.route("/", orderRoutes(container));
  app.route("/", orderPhotoRoutes(container));
  app.route("/", incomingRequestRoutes(container));
  app.route("/", fitCorrectionRoutes(container));
  app.route("/", fitPhotoRoutes(container));
  app.route("/", orderApprovalRoutes(container));
  app.route("/", orderPaymentReportRoutes(container));
  app.route("/", workshopHomeRoutes(container));
  app.route("/", orderPaymentRoutes(container));
  app.route("/", reportRoutes(container));
  app.route("/", stockRoutes(container));
  app.route("/", workshopProfileRoutes(container));
  app.route("/", portfolioRoutes(container));
  app.route("/", publicWorkshopRoutes(container));
  app.route("/", publicRequestRoutes(container));
  app.route("/", publicApprovalRoutes(container));
  app.route("/", designRoutes(container));
  app.route("/", designPhotoRoutes(container));
  app.route("/", designAnalysisRoutes(container));
  app.route("/", designChatRoutes(container));
  app.route("/", inngestRoutes(container));
  app.route("/", patternVersionRoutes(container));
  app.route("/", patternDocumentRoutes(container));
  app.route("/", measurementRoutes(container));
  app.route("/", sizeChartRoutes(container));
  app.route("/", phoneRoutes(container));
  app.route("/", billingRoutes(container));
  app.route("/", profileRoutes(container));
  app.route("/", accountRoutes(container));
  app.route("/", adminRoutes(container));
  app.route("/", adminFabricRoutes(container));
  app.route("/", fabricRoutes(container));
  app.doc31("/openapi.json", OPENAPI_DOCUMENT_CONFIG);
  app.route("/", docsRoutes(container));
  if (container.appInfo.environment !== "production") app.route("/", debugRoutes(container));
  app.notFound(() => {
    throw new NotFoundError("route");
  });
  app.onError(createErrorHandler(container.errorReporter));
  return app;
}
