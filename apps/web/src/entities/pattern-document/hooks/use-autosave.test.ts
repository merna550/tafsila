import { squareDocument } from "@tafsila/test-fixtures";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDocumentSave, flushWhenHidden } from "./use-autosave";

const { apiRequest } = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/shared/api", () => ({ apiRequest, ApiError: class extends Error {} }));

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createDocumentSave", () => {
  it("bases each save on the revision of the one before", async () => {
    const revision = { current: 3 };
    const onSaved = vi.fn();
    const save = createDocumentSave("d1", revision, onSaved);
    apiRequest.mockResolvedValueOnce({ revision: 4 }).mockResolvedValueOnce({ revision: 5 });
    await save(squareDocument);
    await save(squareDocument);
    expect(apiRequest.mock.calls).toEqual(
      [3, 4].map((baseRevision): unknown[] => [
        "/pattern-documents/d1",
        expect.objectContaining({ method: "PUT", body: { document: squareDocument, baseRevision } }),
      ]),
    );
    expect(revision.current).toBe(5);
    expect(onSaved).toHaveBeenLastCalledWith({ revision: 5 });
  });

  it("keeps the revision when the save fails, and one the page adopted meanwhile", async () => {
    const revision = { current: 3 };
    const save = createDocumentSave("d1", revision, () => undefined);
    apiRequest.mockRejectedValueOnce(new Error("network"));
    await expect(save(squareDocument)).rejects.toThrow("network");
    expect(revision.current).toBe(3);
    apiRequest.mockImplementationOnce(() => {
      revision.current = 9;
      return Promise.resolve({ revision: 4 });
    });
    await save(squareDocument);
    expect(revision.current).toBe(9);
  });
});

describe("flushWhenHidden", () => {
  it("saves when the tab is hidden, not when it is shown, and stops when asked", () => {
    const page = Object.assign(new EventTarget(), { visibilityState: "visible" });
    vi.stubGlobal("document", page);
    const flush = vi.fn().mockResolvedValue(true);
    const stop = flushWhenHidden(flush);
    page.dispatchEvent(new Event("visibilitychange"));
    expect(flush).not.toHaveBeenCalled();
    page.visibilityState = "hidden";
    page.dispatchEvent(new Event("visibilitychange"));
    expect(flush).toHaveBeenCalledTimes(1);
    stop();
    page.dispatchEvent(new Event("visibilitychange"));
    expect(flush).toHaveBeenCalledTimes(1);
  });
});
