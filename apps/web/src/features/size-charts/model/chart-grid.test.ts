import type { WorkshopSizeChart } from "@tafsila/schemas";
import { gradeChart } from "@tafsila/utils";
import { describe, expect, it } from "vitest";
import { cellText, editCell, previewGrade, stepText, without, type ChartSizes } from "./chart-grid";

/** Two sizes with a bust and an optional under-bust, millimetres. */
const SIZES = {
  S: { unit: "mm", bust: 880, underBust: 700 },
  M: { unit: "mm", bust: 920 },
  L: { unit: "mm", bust: 960 },
} as unknown as ChartSizes;
const CHART = { sizes: SIZES, sizeOrder: ["S", "M", "L"], baseSize: "M", edited: { L: ["bust"] } };

describe("editCell", () => {
  it("returns a new chart for a changed value in centimetres, Arabic digits included", () => {
    const result = editCell(SIZES, "S", "bust", "٩٠٫٥");
    expect(result.kind === "changed" && (result.sizes.S as Record<string, number>).bust).toBe(905);
  });
  it("reports unchanged, bad text and an empty required cell", () => {
    expect(editCell(SIZES, "S", "bust", "88").kind).toBe("unchanged");
    expect(editCell(SIZES, "S", "bust", "abc")).toEqual({ kind: "error", error: "notANumber" });
    expect(editCell(SIZES, "S", "bust", "")).toEqual({ kind: "error", error: "required" });
  });
  it("lets an optional cell be emptied", () => {
    const result = editCell(SIZES, "S", "underBust", "");
    expect(result.kind === "changed" && "underBust" in (result.sizes.S as object)).toBe(false);
  });
});

describe("table helpers", () => {
  it("shows centimetres and the step from the base to its neighbour", () => {
    expect(cellText(SIZES, "M", "bust")).toBe("92");
    expect(cellText(SIZES, "M", "waist")).toBe("");
    expect(stepText(CHART as unknown as WorkshopSizeChart, "bust")).toBe("4");
  });
  it("drops one key without changing the record", () => {
    expect(without({ a: 1, b: 2 }, "a")).toEqual({ b: 2 });
  });
});

describe("previewGrade", () => {
  it("equals the grading the server runs and keeps hand-edited cells", () => {
    const steps = { bust: 50 };
    expect(previewGrade(CHART, steps)).toEqual(gradeChart({ ...CHART, steps }));
    expect((previewGrade(CHART, steps).S as Record<string, number>).bust).toBe(870);
    expect((previewGrade(CHART, steps).L as Record<string, number>).bust).toBe(960);
  });
});
