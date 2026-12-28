/**
 * De Casteljau subdivision of a cubic, and the point maths that goes with it. A leaf file with no checks and no path
 * code, so the pattern editor page can import it (`@tafsila/engine/subdivide`) without loading the drafting engine.
 */
import type { Segment } from "@tafsila/schemas";
import { type Point, lerp } from "./point";

export { add, distance, lerp, samePoint, scale, sub } from "./point";

/** The points de Casteljau makes when it splits a cubic: the curve becomes from-ab-abc-mid and mid-bcd-cd-to. */
export interface CubicSubdivision {
  /** First handle of the part before the split. */
  readonly ab: Point;
  /** Second handle of the part before the split. */
  readonly abc: Point;
  /** The split point, on the curve. */
  readonly mid: Point;
  /** First handle of the part after the split. */
  readonly bcd: Point;
  /** Second handle of the part after the split. */
  readonly cd: Point;
}

/**
 * Splits a cubic at t (de Casteljau). Both parts together trace the same curve.
 *
 * @param curve - The curve.
 * @param t - Split parameter in [0, 1].
 * @returns The new handles and the split point.
 */
export function subdivideCubic(curve: Extract<Segment, { kind: "cubic" }>, t: number): CubicSubdivision {
  const ab = lerp(curve.from, curve.c1, t);
  const bc = lerp(curve.c1, curve.c2, t);
  const cd = lerp(curve.c2, curve.to, t);
  const abc = lerp(ab, bc, t);
  const bcd = lerp(bc, cd, t);
  return { ab, abc, mid: lerp(abc, bcd, t), bcd, cd };
}
