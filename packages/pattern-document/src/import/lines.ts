/** Small measurements of imported lines that must hold for lines of any length (issue #551). */
import { sampleCubic, type BBox } from "@tafsila/engine/geometry";
import type { Path, Point, Segment } from "@tafsila/schemas";
import { ImportError } from "./errors";

/** Most straight parts one cubic becomes. */
const MAX_PARTS = 256;
/** Largest error of a cubic drawn with n parts is this factor times its bend, divided by n squared. */
const CHORD_ERROR = 0.75;

/**
 * The box around points. Unlike `bbox` of the engine it does not pass them as arguments, which fails above about a
 * hundred thousand.
 *
 * @param points - The points.
 * @returns The box; its sides are infinite when there are no points.
 */
export function boundsOf(points: Iterable<Point>): BBox {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, y } of points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY };
}

/**
 * How many straight parts a cubic needs.
 *
 * @param curve - The cubic.
 * @param toleranceMm - Largest distance from the curve.
 * @returns The number, at least 1.
 */
function partsOf({ from, c1, c2, to }: Extract<Segment, { kind: "cubic" }>, toleranceMm: number): number {
  const bend = Math.max(
    Math.hypot(from.x - 2 * c1.x + c2.x, from.y - 2 * c1.y + c2.y),
    Math.hypot(c1.x - 2 * c2.x + to.x, c1.y - 2 * c2.y + to.y),
  );
  return Math.min(MAX_PARTS, Math.max(1, Math.ceil(Math.sqrt((CHORD_ERROR * bend) / toleranceMm))));
}

/**
 * The points along a line, one after the other, so that a long one does not have to fit in memory.
 *
 * @param path - The line.
 * @param toleranceMm - Largest distance of the straight parts from its curves.
 * @yields {Point} The points, from the start to the end.
 */
export function* pointsAlong(path: Path, toleranceMm: number): Generator<Point> {
  if (path[0]) yield path[0].from;
  for (const segment of path) {
    if (segment.kind === "line") yield segment.to;
    else yield* sampleCubic(segment, partsOf(segment, toleranceMm)).slice(1);
  }
}

/**
 * A line as points.
 *
 * @param path - The line.
 * @param toleranceMm - Largest distance of the straight parts from its curves.
 * @param maxPoints - Most points; only a line that is not checked yet needs it.
 * @returns The points, from the start to the end.
 * @throws {ImportError} IMPORT_TOO_COMPLEX above it.
 */
export function flattened(path: Path, toleranceMm: number, maxPoints = Infinity): Point[] {
  const points: Point[] = [];
  for (const point of pointsAlong(path, toleranceMm)) {
    if (points.length >= maxPoints) throw new ImportError("IMPORT_TOO_COMPLEX");
    points.push(point);
  }
  return points;
}

/**
 * Moves every point of a line.
 *
 * @param path - The line.
 * @param move - Gives the new place of a point.
 * @returns The moved line.
 */
export function mapPath(path: Path, move: (point: Point) => Point): Path {
  return path.map((segment) =>
    segment.kind === "line"
      ? { kind: "line", from: move(segment.from), to: move(segment.to) }
      : {
          kind: "cubic",
          from: move(segment.from),
          c1: move(segment.c1),
          c2: move(segment.c2),
          to: move(segment.to),
        },
  );
}
