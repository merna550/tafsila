import { describe, expect, it } from "vitest";
import { LINE_STYLES, printDashMm, printWidthMm } from "./line-style";

describe("line styles", () => {
  it("makes the cut line the strongest and guides the lightest", () => {
    const weights = Object.values(LINE_STYLES).map((style) => style.weight);
    expect(LINE_STYLES.cut.weight).toBe(Math.max(...weights));
    expect(LINE_STYLES.construction.weight).toBe(Math.min(...weights));
  });

  it("prints the cut line 0.36 mm and the stitch line 0.18 mm wide", () => {
    expect(printWidthMm("cut")).toBeCloseTo(0.36, 9);
    expect(printWidthMm("stitch")).toBeCloseTo(0.18, 9);
  });

  it("scales the dash with the weight", () => {
    const [dash, gap] = printDashMm("stitch");
    expect(dash).toBeCloseTo(1.05, 9);
    expect(gap).toBeCloseTo(0.6, 9);
    expect(printDashMm("cut")).toEqual([]);
  });
});
