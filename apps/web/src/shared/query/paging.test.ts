import { describe, expect, it } from "vitest";
import { nextOffset } from "./paging";

describe("nextOffset", () => {
  it.each([
    [{ items: [1, 2], total: 5, limit: 2, offset: 2 }, 4],
    [{ items: [1], total: 5, limit: 2, offset: 4 }, undefined],
    // Rows deleted meanwhile: an empty page never asks for itself again.
    [{ items: [], total: 5, limit: 2, offset: 2 }, undefined],
  ])("after %j comes %s", (page, next) => {
    expect(nextOffset(page)).toBe(next);
  });
});
