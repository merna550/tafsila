import { describe, expect, it } from "vitest";
import { toVersionRows, versionTime } from "./version-rows";

/** 12:00 in Cairo. */
const NOW = new Date("2026-12-16T10:00:00.000Z");

describe("versionTime", () => {
  it.each([
    ["2026-12-16T09:48:00.000Z", "12 minutes ago"],
    ["2026-12-15T22:30:00.000Z", "11 hours ago"],
    ["2026-12-15T07:40:00.000Z", "yesterday 09:40"],
    ["2026-12-14T07:40:00.000Z", "December 14 09:40"],
  ])("says when %s was", (at, text) => {
    expect(versionTime(new Date(at), NOW, "en")).toBe(text);
  });

  it("counts hours over midnight while the version is recent", () => {
    const night = new Date("2026-12-15T23:00:00.000Z");
    expect(versionTime(new Date("2026-12-15T21:00:00.000Z"), night, "en")).toBe("2 hours ago");
  });

  it("writes Arabic with Western digits", () => {
    expect(versionTime(new Date("2026-12-15T07:40:00.000Z"), NOW, "ar")).toBe("أمس 09:40");
  });
});

describe("toVersionRows", () => {
  it("never lets the first state be deleted", () => {
    const createdAt = NOW.toISOString();
    const rows = toVersionRows(
      [
        { id: "b", versionNo: 2, kind: "manual", createdAt },
        { id: "a", versionNo: 1, kind: "start", createdAt },
      ],
      NOW,
      "en",
    );
    expect(rows).toEqual([
      { id: "b", versionNo: 2, kind: "manual", when: "now", canDelete: true },
      { id: "a", versionNo: 1, kind: "start", when: "now", canDelete: false },
    ]);
  });
});
