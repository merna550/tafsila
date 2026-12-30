/** Works back from a cut line to the stitch line an allowance inside it (issue #551). */
import { distancePointToPolyline, offsetPath, selfIntersections, signedArea } from "@tafsila/engine/geometry";
import type { Path, Point } from "@tafsila/schemas";
import { flattened } from "./lines";

/** Straight parts of a curve stay this close to it when two lines are compared, mm. */
const COMPARE_TOLERANCE_MM = 0.005;

/**
 * Runs a step of the engine that throws when a line cannot be drawn.
 *
 * @param step - The step.
 * @returns Its result, or null.
 */
function orNull<Result>(step: () => Result): Result | null {
  try {
    return step();
  } catch {
    return null;
  }
}

/**
 * The line an allowance inside a cut line.
 *
 * @param cut - The cut line.
 * @param allowanceMm - The allowance.
 * @returns The stitch line, or null when none fits or it crosses itself.
 */
export function stitchLineInside(cut: Path, allowanceMm: number): Path | null {
  const area = signedArea(flattened(cut, COMPARE_TOLERANCE_MM));
  const stitch = orNull(() => offsetPath(cut, area >= 0 ? -allowanceMm : allowanceMm));
  if (!stitch) return null;
  const isTurned = signedArea(flattened(stitch, COMPARE_TOLERANCE_MM)) * area <= 0;
  const crossings = isTurned ? null : orNull(() => selfIntersections(stitch));
  return crossings?.length === 0 ? stitch : null;
}

/**
 * How far any point of one line is from the other line.
 *
 * @param line - The points to measure from.
 * @param other - The line to measure to.
 * @param limitMm - Stops at the first point farther than this.
 * @returns True when all are within the limit.
 */
function isNear(line: readonly Point[], other: readonly Point[], limitMm: number): boolean {
  return line.every((point) => distancePointToPolyline(point, other) <= limitMm);
}

/**
 * Whether two closed lines are the same within a distance.
 *
 * @param a - One line.
 * @param b - The other.
 * @param limitMm - Largest distance.
 * @returns True when no part of either is farther from the other.
 */
export function isSameLine(a: Path, b: Path, limitMm: number): boolean {
  const [first, second] = [a, b].map((path) => flattened(path, COMPARE_TOLERANCE_MM)) as [Point[], Point[]];
  return isNear(first, second, limitMm) && isNear(second, first, limitMm);
}
