import { createRoute, z } from "@hono/zod-openapi";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";
import { createContainer } from "../container";
import { buildOpenApiDocument, renderOpenApiDocument } from "./document";

type Doc = {
  openapi: string;
  paths: Record<string, Record<string, Record<string, unknown>>>;
  components: { securitySchemes: Record<string, unknown> };
};
const doc = buildOpenApiDocument() as Doc;
type Schema = { properties: Record<string, { example?: string }> };
const responseSchema = (path: string, status: string): Schema =>
  (
    doc.paths[path]!.get!.responses as Record<string, { content: { "application/json": { schema: Schema } } }>
  )[status]!.content["application/json"].schema;
const ERROR_KEYS = ["code", "message_ar", "message_en", "request_id"];

describe("OpenAPI document", () => {
  it("is OpenAPI 3.1 and lists exactly the API routes", () => {
    expect(doc.openapi).toBe("3.1.0");
    expect(Object.keys(doc.paths).sort((a, b) => a.localeCompare(b))).toEqual([
      "/api/account",
      "/api/admin/designs",
      "/api/admin/fabric-rules",
      "/api/admin/fabric-rules/{id}",
      "/api/admin/fabrics",
      "/api/admin/fabrics/{id}",
      "/api/admin/size-charts/default",
      "/api/admin/stats",
      "/api/admin/unsupported-features",
      "/api/admin/users",
      "/api/admin/users/{id}",
      "/api/billing/products",
      "/api/clients",
      "/api/clients/{id}",
      "/api/clients/{id}/correction-hints",
      "/api/clients/{id}/correction-hints/{key}/accept",
      "/api/clients/import",
      "/api/debug/error",
      "/api/designs",
      "/api/designs/{id}",
      "/api/designs/{id}/analysis",
      "/api/designs/{id}/analyze",
      "/api/designs/{id}/chat",
      "/api/designs/{id}/chat/{msgId}/apply",
      "/api/designs/{id}/photos",
      "/api/designs/{id}/photos/{slot}",
      "/api/designs/{id}/versions",
      "/api/fabrics/recommend",
      "/api/health",
      "/api/me",
      "/api/me/credits",
      "/api/measurements",
      "/api/measurements/{id}",
      "/api/measurements/from-chart",
      "/api/order-payments",
      "/api/order-payments/{id}/void",
      "/api/order-payments/outstanding",
      "/api/order-payments/summary",
      "/api/orders",
      "/api/orders/{id}",
      "/api/orders/{id}/approval",
      "/api/orders/{id}/change-requests",
      "/api/orders/{id}/events",
      "/api/orders/{id}/fit-corrections",
      "/api/orders/{id}/fit-corrections/apply",
      "/api/orders/{id}/fit-photos",
      "/api/orders/{id}/fit-photos/{slot}",
      "/api/orders/{id}/messages",
      "/api/orders/{id}/payments",
      "/api/orders/{id}/photos",
      "/api/orders/{id}/photos/{n}",
      "/api/orders/{id}/quote",
      "/api/orders/{id}/quote/apply",
      "/api/orders/{id}/similar-prices",
      "/api/orders/{id}/stage",
      "/api/orders/{id}/stock-uses",
      "/api/orders/loss-list",
      "/api/pattern-documents",
      "/api/pattern-documents/{id}",
      "/api/pattern-documents/{id}/versions",
      "/api/pattern-documents/{id}/versions/{versionId}",
      "/api/pattern-documents/{id}/versions/{versionId}/restore",
      "/api/phone",
      "/api/phone/code",
      "/api/phone/verify",
      "/api/price-templates",
      "/api/price-templates/{id}",
      "/api/profile",
      "/api/public/approvals/{token}",
      "/api/public/approvals/{token}/approve",
      "/api/public/approvals/{token}/note",
      "/api/public/workshops/{slug}",
      "/api/public/workshops/{slug}/requests",
      "/api/reports",
      "/api/reports/{id}",
      "/api/reports/preview",
      "/api/requests",
      "/api/requests/{id}/accept",
      "/api/requests/{id}/decline",
      "/api/size-charts",
      "/api/size-charts/{id}",
      "/api/size-charts/{id}/export",
      "/api/size-charts/{id}/grade",
      "/api/size-charts/default",
      "/api/stock",
      "/api/stock/{id}",
      "/api/stock/{id}/movements",
      "/api/stock/summary",
      "/api/versions/{id}",
      "/api/versions/{id}/fabric",
      "/api/versions/{id}/restore",
      "/api/workshop/home",
      "/api/workshop/portfolio",
      "/api/workshop/portfolio/{id}",
      "/api/workshop/portfolio/candidates",
      "/api/workshop/portfolio/order",
      "/api/workshop/portfolio/upload-url",
      "/api/workshop/profile",
      "/api/workshop/profile/stats",
    ]);
  });

  it("documents the fabric operations with their error responses", () => {
    expect(Object.keys(doc.paths["/api/versions/{id}/fabric"]!).sort((a, b) => a.localeCompare(b))).toEqual([
      "get",
      "put",
    ]);
    expect(Object.keys(doc.paths["/api/admin/fabrics/{id}"]!).sort((a, b) => a.localeCompare(b))).toEqual([
      "delete",
      "patch",
    ]);
    const rules = doc.paths["/api/admin/fabric-rules"]!.post!.responses as object;
    expect(Object.keys(rules)).toEqual(expect.arrayContaining(["201", "401", "403", "409", "422"]));
    const calc = doc.paths["/api/versions/{id}/fabric"]!.put!.responses as object;
    expect(Object.keys(calc)).toEqual(expect.arrayContaining(["200", "404", "422"]));
  });

  it("documents the account deletion with its 403 and 204 responses and the profile operations", () => {
    expect(
      Object.keys(doc.paths["/api/account"]!.delete!.responses as object).sort((a, b) => a.localeCompare(b)),
    ).toEqual(["204", "400", "401", "403", "500"]);
    expect(Object.keys(doc.paths["/api/profile"]!).sort((a, b) => a.localeCompare(b))).toEqual([
      "get",
      "patch",
    ]);
  });

  it("lists the fourteen client and measurement operations and the MEASUREMENTS_INVALID response", () => {
    const operations = Object.entries(doc.paths)
      .filter(([path]) => path.startsWith("/api/clients") || path.startsWith("/api/measurements"))
      .flatMap(([path, item]) => Object.keys(item).map((method) => `${method.toUpperCase()} ${path}`))
      .sort((a, b) => a.localeCompare(b));
    expect(operations).toEqual([
      "DELETE /api/clients/{id}",
      "DELETE /api/measurements/{id}",
      "GET /api/clients",
      "GET /api/clients/{id}",
      "GET /api/clients/{id}/correction-hints",
      "GET /api/measurements",
      "GET /api/measurements/{id}",
      "PATCH /api/clients/{id}",
      "POST /api/clients",
      "POST /api/clients/{id}/correction-hints/{key}/accept",
      "POST /api/clients/import",
      "POST /api/measurements",
      "POST /api/measurements/from-chart",
      "PUT /api/measurements/{id}",
    ]);
    const post = doc.paths["/api/measurements"]!.post!;
    expect(Object.keys(post.responses as object)).toContain("422");
  });

  it("documents bearer auth on /api/me with the standard 401 body", () => {
    expect(doc.components.securitySchemes.bearerAuth).toEqual({
      type: "http",
      scheme: "bearer",
      bearerFormat: "JWT",
    });
    const me = doc.paths["/api/me"]!.get!;
    expect(me.security).toEqual([{ bearerAuth: [] }]);
    const schema = responseSchema("/api/me", "401");
    for (const key of ERROR_KEYS) expect(Object.keys(schema.properties)).toContain(key);
  });

  it("documents the health fields with examples", () => {
    const schema = responseSchema("/api/health", "200");
    expect(Object.keys(schema.properties)).toEqual(["status", "environment", "version", "gitSha", "time"]);
    expect(schema.properties.version?.example).toBe("1.2.3");
  });

  it("is byte-stable between runs", () => {
    expect(renderOpenApiDocument()).toBe(renderOpenApiDocument());
  });
});

describe("OpenAPI routes", () => {
  const appFor = (environment: string) =>
    createApp(createContainer({ appInfo: { environment, version: "1", gitSha: "x" } }));

  it("GET /api/openapi.json serves the same document", async () => {
    const res = await appFor("test").request("/api/openapi.json");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(buildOpenApiDocument());
  });

  it("GET /api/docs is HTML outside production and 404 in production", async () => {
    const res = await appFor("test").request("/api/docs");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect((await appFor("production").request("/api/docs")).status).toBe(404);
  });
});

describe("request validation hook", () => {
  it("turns a Zod failure into the standard VALIDATION_FAILED body", async () => {
    const probe = createApp(createContainer());
    const route = createRoute({
      method: "post",
      path: "/probe",
      request: { body: { content: { "application/json": { schema: z.object({ name: z.string() }) } } } },
      responses: { 200: { description: "ok" } },
    });
    probe.openapi(route, (c) => c.json({ ok: true }, 200));
    const res = await probe.request("/api/probe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: 5 }),
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code: string; details: { fields: Record<string, string> } };
    expect(body.code).toBe("VALIDATION_FAILED");
    expect(Object.keys(body.details.fields)).toContain("name");
  });
});
