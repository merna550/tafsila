import { squareDocument } from "@tafsila/test-fixtures";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { openVersionDocument } from "./use-pattern-documents";

const { apiRequest } = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/shared/api", () => ({ apiRequest }));

const detail = { id: "d1", revision: 4, document: squareDocument };

beforeEach(() => {
  vi.resetAllMocks();
});

/**
 * The calls that were made.
 *
 * @returns Method and path of each.
 */
const calls = (): string[] =>
  apiRequest.mock.calls.map(
    ([path, options]) => `${(options as { method?: string }).method ?? "GET"} ${String(path)}`,
  );

describe("openVersionDocument", () => {
  it("opens the drawing that was changed last", async () => {
    apiRequest.mockResolvedValueOnce({ items: [{ id: "d1" }] }).mockResolvedValueOnce(detail);
    expect(await openVersionDocument("v1")).toEqual(detail);
    expect(calls()).toEqual(["GET /pattern-documents", "GET /pattern-documents/d1"]);
    expect(apiRequest.mock.calls[0]![1]).toMatchObject({ query: { sourceVersionId: "v1", limit: 1 } });
  });

  it("makes one on the first visit", async () => {
    apiRequest.mockResolvedValueOnce({ items: [] }).mockResolvedValueOnce(detail);
    expect(await openVersionDocument("v1")).toMatchObject({ id: "d1", document: squareDocument });
    expect(calls()).toEqual(["GET /pattern-documents", "POST /pattern-documents"]);
    expect(apiRequest.mock.calls[1]![1]).toMatchObject({ body: { versionId: "v1" } });
  });

  it("refuses a drawing that breaks the format instead of opening it", async () => {
    const document = { ...squareDocument, pieces: [{}] };
    apiRequest
      .mockResolvedValueOnce({ items: [{ id: "d1" }] })
      .mockResolvedValueOnce({ ...detail, document });
    await expect(openVersionDocument("v1")).rejects.toThrow();
  });
});
