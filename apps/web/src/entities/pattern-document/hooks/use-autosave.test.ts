import { squareDocument } from "@tafsila/test-fixtures";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDocumentSave, flushWhenHidden, flushWhenOnline } from "./use-autosave";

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
    const stored = { current: { revision: 3, isDetached: false } };
    const onSaved = vi.fn();
    const save = createDocumentSave("d1", stored, onSaved);
    apiRequest.mockResolvedValueOnce({ revision: 4 }).mockResolvedValueOnce({ revision: 5 });
    await save(squareDocument);
    await save(squareDocument);
    expect(apiRequest.mock.calls).toEqual(
      [3, 4].map((baseRevision): unknown[] => [
        "/pattern-documents/d1",
        expect.objectContaining({ method: "PUT", body: { document: squareDocument, baseRevision } }),
      ]),
    );
    expect(stored.current.revision).toBe(5);
    expect(onSaved).toHaveBeenLastCalledWith({ revision: 5 });
  });

  it("keeps the revision when the save fails, and one the page adopted meanwhile", async () => {
    const stored = { current: { revision: 3, isDetached: false } };
    const save = createDocumentSave("d1", stored, () => undefined);
    apiRequest.mockRejectedValueOnce(new Error("network"));
    await expect(save(squareDocument)).rejects.toThrow("network");
    expect(stored.current.revision).toBe(3);
    apiRequest.mockImplementationOnce(() => {
      stored.current = { revision: 9, isDetached: false };
      return Promise.resolve({ revision: 4 });
    });
    await save(squareDocument);
    expect(stored.current.revision).toBe(9);
  });
});

describe("the mark of a drawing edited by hand", () => {
  const origin = { kind: "engine", engineVersion: "1", createdFrom: "x", detached: false } as const;
  const untouched = { ...squareDocument, origin };
  const edited = { ...squareDocument, origin: { ...origin, detached: true } };

  it("stays on what is sent after the edits were undone, even when the first answer was lost", async () => {
    const save = createDocumentSave("d1", { current: { revision: 1, isDetached: false } }, () => undefined);
    apiRequest.mockResolvedValueOnce({ revision: 2 }).mockRejectedValueOnce(new Error("lost"));
    await save(untouched);
    await expect(save(edited)).rejects.toThrow("lost");
    apiRequest.mockResolvedValueOnce({ revision: 3 });
    await save(untouched);
    const sent = apiRequest.mock.calls.map(
      ([, options]) => (options as { body: { document: typeof edited } }).body.document.origin.detached,
    );
    expect(sent).toEqual([false, true, true]);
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

describe("flushWhenOnline", () => {
  it("saves when the internet is back, and stops when asked", () => {
    const page = new EventTarget();
    vi.stubGlobal("window", page);
    const flush = vi.fn().mockResolvedValue(true);
    const stop = flushWhenOnline(flush);
    page.dispatchEvent(new Event("online"));
    stop();
    page.dispatchEvent(new Event("online"));
    expect(flush).toHaveBeenCalledTimes(1);
  });
});
