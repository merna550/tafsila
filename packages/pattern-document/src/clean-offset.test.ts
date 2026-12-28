/** The 12 outlines of the spike: a closed cut line without crossings, everywhere at its allowance. */
import {
  closestPointOnPolyline,
  isClosed,
  offsetPath,
  samplePath,
  selfIntersections,
  signedArea,
} from "@tafsila/engine/geometry";
import type { Path } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { SHAPES } from "../spike/shapes";
import { cleanOffset } from "./clean-offset";

describe("cleanOffset", () => {
  it.each(SHAPES.map((s) => [s.name, s] as const))("%s", (_name, shape) => {
    const sign = signedArea(samplePath(shape.path)) >= 0 ? 1 : -1;
    const engine = (): Path | null => {
      try {
        return offsetPath(
          shape.path,
          shape.mm.map((d) => d * sign),
        );
      } catch {
        return null;
      }
    };
    const result = cleanOffset(shape.path, shape.mm, engine)!;
    expect(isClosed(result.path)).toBe(true);
    expect(selfIntersections(result.path)).toEqual([]);
    const stitch = samplePath(shape.path, 200);
    const least = Math.min(...shape.mm);
    for (const p of samplePath(result.path, 16)) {
      const q = closestPointOnPolyline(p, stitch);
      expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(least - 0.1);
    }
  });
});
