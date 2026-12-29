import { describe, expect, it } from "vitest";
import { toVersionRows } from "./version-rows";

describe("toVersionRows", () => {
  it("gives the Cairo day and time and never lets the first state be deleted", () => {
    const createdAt = "2026-12-15T22:30:00.000Z";
    const rows = toVersionRows(
      [
        { id: "b", versionNo: 2, kind: "manual", createdAt },
        { id: "a", versionNo: 1, kind: "start", createdAt },
      ],
      "en",
    );
    expect(rows).toEqual([
      { id: "b", versionNo: 2, kind: "manual", day: "December 16", time: "00:30", canDelete: true },
      { id: "a", versionNo: 1, kind: "start", day: "December 16", time: "00:30", canDelete: false },
    ]);
  });
});
