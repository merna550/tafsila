/** Splitting a cubic: known points, and the same curve as before the split. */
import { describe, expect, it } from "vitest";
import { pointOnCubic, splitCubic } from "./bezier";
import { cubicSeg } from "./segment";
import { subdivideCubic } from "./subdivide";

const curve = cubicSeg({ x: 0, y: 0 }, { x: 0, y: 64 }, { x: 64, y: 64 }, { x: 64, y: 0 });

describe("subdivideCubic", () => {
  it("gives the de Casteljau points at a quarter of the curve", () => {
    expect(subdivideCubic(curve, 0.25)).toEqual({
      ab: { x: 0, y: 16 },
      abc: { x: 4, y: 28 },
      mid: { x: 10, y: 36 },
      bcd: { x: 28, y: 60 },
      cd: { x: 64, y: 48 },
    });
  });

  it("gives splitCubic its two parts, which stay on the curve", () => {
    const { ab, abc, mid, bcd, cd } = subdivideCubic(curve, 0.25);
    const parts = splitCubic(curve, 0.25);
    expect(parts).toEqual([cubicSeg(curve.from, ab, abc, mid), cubicSeg(mid, bcd, cd, curve.to)]);
    expect(pointOnCubic(parts[1], 0.5)).toEqual(pointOnCubic(curve, 0.625));
  });
});
