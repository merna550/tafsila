import { describe, expect, it } from "vitest";
import { gridPaths, rulerMarks } from "./rulers";

describe("rulerMarks", () => {
  it("marks every centimetre and five when they fit", () => {
    const marks = rulerMarks({ zoom: 1, originPx: 30, lengthPx: 200 });
    expect(marks[0]).toEqual({ px: 0, cm: -3, isMajor: false });
    expect(marks.filter((m) => m.isMajor).map((m) => m.cm)).toEqual([0, 5, 10, 15]);
    expect(marks.every((m) => m.px >= 0 && m.px <= 200)).toBe(true);
  });

  it("drops the thin lines when a centimetre is under 6 px, and spreads the numbers", () => {
    const marks = rulerMarks({ zoom: 0.1, originPx: 0, lengthPx: 1000 });
    expect(marks.every((m) => m.isMajor)).toBe(true);
    expect(marks[1]!.px - marks[0]!.px).toBeGreaterThanOrEqual(44);
  });

  it("keeps few marks when zoomed in", () => {
    const marks = rulerMarks({ zoom: 12, originPx: 0, lengthPx: 1200 });
    expect(marks.map((m) => m.cm)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("never prints minus zero", () => {
    expect(rulerMarks({ zoom: 1, originPx: 0, lengthPx: 5 })[0]!.cm).toBe(0);
    expect(Object.is(rulerMarks({ zoom: 1, originPx: 0, lengthPx: 5 })[0]!.cm, -0)).toBe(false);
  });
});

describe("gridPaths", () => {
  it("splits thin and strong lines", () => {
    const axis = { zoom: 1, originPx: 0, lengthPx: 50 };
    const { minor, major } = gridPaths(axis, axis);
    expect(major).toBe("M 0 0 V 50 M 50 0 V 50 M 0 0 H 50 M 0 50 H 50");
    expect(minor.match(/M/g)).toHaveLength(8);
  });
});
