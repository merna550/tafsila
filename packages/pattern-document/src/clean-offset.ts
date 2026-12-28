/**
 * Seam allowance for free-hand outlines (spike #541). The engine's `offsetPath` is used as it is; when its cut line
 * crosses itself, or it refuses the shape, a raw offset is split into loops at its crossings and the outer loop is kept
 * (the border of the area with positive winding, as in Clipper, but on Béziers).
 */
import {
  intersectSegments,
  isClosed,
  lineLine,
  offsetPath,
  pointOnSegment,
  samplePath,
  selfIntersections,
  signedArea,
  splitSegmentAt,
  tangentOnSegment,
} from "@tafsila/engine/geometry";
import type { Path, Point, Segment } from "@tafsila/schemas";

/** Engine limit: a mitre may reach this many times the allowance (same value as `MITRE_LIMIT`). */
const MITRE_LIMIT = 4;
/** Crossings closer than this are the same crossing, mm. */
const SAME_MM = 0.003;
/**
 * Tries in order. When two sides of the raw offset lie exactly on each other (the two tops beside a narrow slot) their
 * crossings cannot be counted; a few thousandths of a mm more allowance, different on each side, separates them.
 */
const NUDGES_MM = [0, 0.003, 0.007, 0.013, 0.021];
/**
 * A factor from 1 to 2 that differs from one corner or side to the next.
 *
 * @param index - Corner or side number.
 * @returns The factor.
 */
const vary = (index: number): number => 1 + ((index * 0.618) % 1);
/** How far inside an inside corner the raw offset passes, mm. */
const STEP_IN_MM = 0.05;
/** Segments up to this long are left out of the cut line: the engine calls anything under 0.01 mm a point. */
const SPECK_MM = 0.0101;
/** Halvings of a curve that bends tighter than its allowance before it is replaced by a short line. */
const MAX_SPLITS = 5;

/**
 * Distance between two points.
 *
 * @param a - First.
 * @param b - Second.
 * @returns Distance in mm.
 */
const gap = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * A line, or nothing when the points coincide.
 *
 * @param from - Start.
 * @param to - End.
 * @returns Zero or one segment.
 */
const lineTo = (from: Point, to: Point): Segment[] =>
  gap(from, to) < 1e-6 ? [] : [{ kind: "line", from, to }];

/**
 * A point moved sideways off a segment by the allowance.
 *
 * @param seg - The segment.
 * @param t - Position on it.
 * @param mm - Allowance (positive to the right of travel).
 * @returns The moved point.
 */
function sidePoint(seg: Segment, t: number, mm: number): Point {
  const p = pointOnSegment(seg, t);
  const d = tangentOnSegment(seg, t);
  return { x: p.x + d.y * mm, y: p.y - d.x * mm };
}

/**
 * Offsets one segment and never refuses: where the curve bends tighter than the allowance it is halved, and a part
 * still too tight becomes a short line (it lies in a loop that the clean-up removes).
 *
 * @param seg - The segment.
 * @param mm - Allowance.
 * @param depth - Halvings so far.
 * @returns Offset segments in order.
 */
function rawSegment(seg: Segment, mm: number, depth = 0): Segment[] {
  if (mm === 0) return [seg];
  const start = sidePoint(seg, 0, mm);
  const end = sidePoint(seg, 1, mm);
  try {
    const curve = offsetPath([seg], mm);
    // On very short curves the engine reads the direction from the chord, so check that its ends are the true ones.
    if (gap(curve[0]!.from, start) < SPECK_MM && gap(curve.at(-1)!.to, end) < SPECK_MM) return curve;
  } catch {
    // Too tight: halve it below.
  }
  if (depth >= MAX_SPLITS) return [{ kind: "line", from: start, to: end }];
  const [a, b] = splitSegmentAt(seg, 0.5);
  const [head, tail] = [rawSegment(a, mm, depth + 1), rawSegment(b, mm, depth + 1)];
  // At a cusp the side flips over, so the two halves may end apart.
  return [...head, ...lineTo(head.at(-1)!.to, tail[0]!.from), ...tail];
}

/**
 * A point just inside the stitch line at an inside corner. Going through the corner itself can draw two sides exactly
 * on top of each other, whose crossings cannot be counted, so each corner steps in by a slightly different amount. The
 * point lies in a loop that is dropped, so the cut line does not change.
 *
 * @param corner - The corner.
 * @param a - Direction before it.
 * @param b - Direction after it.
 * @param index - Corner number, to vary the step.
 * @returns The point.
 */
function insideOf(corner: Point, a: Point, b: Point, index: number): Point {
  const step = STEP_IN_MM * vary(index);
  const n = { x: -(a.y + b.y), y: a.x + b.x };
  const size = Math.hypot(n.x, n.y) || 1;
  const skew = 0.4 * step;
  return { x: corner.x + (n.x / size) * step + a.x * skew, y: corner.y + (n.y / size) * step + a.y * skew };
}

/**
 * The raw offset: outside corners get a mitre (cut square past the limit), inside corners go back through the corner
 * point so their loops turn the wrong way and drop out.
 *
 * @param path - Closed anticlockwise stitch line.
 * @param mm - Allowance per segment.
 * @returns A closed path that may cross itself.
 */
export function rawOffset(path: Path, mm: readonly number[]): Segment[] {
  const parts = path.map((seg, i) => rawSegment(seg, mm[i]!));
  return parts.flatMap((part, i) => {
    const next = parts[(i + 1) % parts.length]!;
    const corner = path[i]!.to;
    const end = part.at(-1)?.to ?? corner;
    const start = next[0]?.from ?? corner;
    const a = tangentOnSegment(path[i]!, 1);
    const b = tangentOnSegment(path[(i + 1) % path.length]!, 0);
    if (gap(end, start) < 1e-6) return part;
    if (a.x * b.y - a.y * b.x <= 0) {
      const via = insideOf(corner, a, b, i);
      return [...part, ...lineTo(end, via), ...lineTo(via, start)];
    }
    const tip = lineLine(
      { from: end, to: { x: end.x + a.x, y: end.y + a.y } },
      { from: start, to: { x: start.x + b.x, y: start.y + b.y } },
      true,
    );
    if (!tip || tip.t1 <= 0 || tip.t2 >= 0) return [...part, ...lineTo(end, start)];
    const d = Math.max(mm[i]!, mm[(i + 1) % mm.length]!);
    const reach = gap(corner, tip.point);
    if (reach <= MITRE_LIMIT * d) return [...part, ...lineTo(end, tip.point), ...lineTo(tip.point, start)];
    const f = Math.min(1, Math.max(0, (MITRE_LIMIT * d - d) / (reach - d)));
    const p = { x: end.x + (tip.point.x - end.x) * f, y: end.y + (tip.point.y - end.y) * f };
    const q = { x: start.x + (tip.point.x - start.x) * f, y: start.y + (tip.point.y - start.y) * f };
    return [...part, ...lineTo(end, p), ...lineTo(p, q), ...lineTo(q, start)];
  });
}

/** An axis-aligned box. */
type Box = readonly [number, number, number, number];

/**
 * Box around a segment's control points.
 *
 * @param s - The segment.
 * @returns min x, min y, max x, max y.
 */
function boxOf(s: Segment): Box {
  const pts = s.kind === "line" ? [s.from, s.to] : [s.from, s.c1, s.c2, s.to];
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/**
 * Crossings of two segments; curves that lie on each other have no countable crossings and give none.
 *
 * @param a - First segment.
 * @param b - Second segment.
 * @returns The crossings.
 */
function crossings(a: Segment, b: Segment): ReturnType<typeof intersectSegments> {
  try {
    return intersectSegments(a, b);
  } catch {
    return [];
  }
}

/** One crossing, as positions along the whole path (segment index plus parameter) on both strands. */
interface Knot {
  readonly u: number;
  readonly v: number;
  readonly point: Point;
}

/**
 * Whether two positions lie on the same or a neighbouring segment of a closed path.
 *
 * @param a - First position.
 * @param b - Second position.
 * @param n - Segments in the path.
 * @returns True when they are at most about one segment apart.
 */
function isNear(a: number, b: number, n: number): boolean {
  const d = Math.abs(a - b);
  return Math.min(d, n - d) <= 1 + 1e-6;
}

/**
 * Every place the path crosses itself, each once. The join of two neighbours is not a crossing.
 *
 * @param path - Closed path.
 * @returns The crossings.
 */
function findKnots(path: readonly Segment[]): Knot[] {
  const knots: Knot[] = [];
  const boxes = path.map(boxOf);
  const n = path.length;
  for (let i = 0; i < n; i += 1)
    for (let j = i + 1; j < n; j += 1) {
      const [a, b] = [boxes[i]!, boxes[j]!];
      if (a[0] > b[2] || b[0] > a[2] || a[1] > b[3] || b[1] > a[3]) continue;
      const join = j === i + 1 ? path[i]!.to : undefined;
      const wrap = i === 0 && j === n - 1 ? path[0]!.from : undefined;
      for (const hit of crossings(path[i]!, path[j]!)) {
        if ((join && gap(join, hit.point) < SAME_MM) || (wrap && gap(wrap, hit.point) < SAME_MM)) continue;
        const knot = { u: i + hit.t1, v: j + hit.t2, point: hit.point };
        const twin = knots.some(
          (k) => gap(k.point, knot.point) < SAME_MM && isNear(k.u, knot.u, n) && isNear(k.v, knot.v, n),
        );
        if (!twin) knots.push(knot);
      }
    }
  return knots;
}

/**
 * The part of a closed path between two positions.
 *
 * @param path - Closed path.
 * @param from - Start position.
 * @param to - End position; before `from` when the part passes the end of the path.
 * @returns The segments in between.
 */
function stretch(path: readonly Segment[], from: number, to: number): Segment[] {
  const n = path.length;
  const end = to > from ? to : to + n;
  const out: Segment[] = [];
  for (let i = Math.floor(from); i < end; i += 1) {
    const a = Math.max(0, from - i);
    const b = Math.min(1, end - i);
    if (b - a <= 1e-12) continue;
    let seg = path[i % n]!;
    if (b < 1) [seg] = splitSegmentAt(seg, b);
    if (a > 0) [, seg] = splitSegmentAt(seg, a / b);
    if (gap(seg.from, seg.to) > 1e-7) out.push(seg);
  }
  return out;
}

/**
 * Splits a path that crosses itself into loops that do not: at every crossing the walk changes to the other strand.
 * The loops found this way are the borders between areas of different winding, so the largest one is the outer
 * border, and no small part has to be classified by probing beside it.
 *
 * @param path - Closed path.
 * @param knots - Its crossings.
 * @returns Closed loops.
 */
function loopsOf(path: readonly Segment[], knots: readonly Knot[]): Segment[][] {
  const stops = knots
    .flatMap((k, id) => [
      { at: k.u, id },
      { at: k.v, id },
    ])
    .sort((a, b) => a.at - b.at);
  const partner = stops.map((s, i) => stops.findIndex((o, j) => j !== i && o.id === s.id));
  const seen = new Set<number>();
  const loops: Segment[][] = [];
  stops.forEach((_, first) => {
    if (seen.has(first)) return;
    const loop: Segment[] = [];
    let at = first;
    while (!seen.has(at)) {
      seen.add(at);
      const next = (at + 1) % stops.length;
      loop.push(...stretch(path, stops[at]!.at, stops[next]!.at));
      at = partner[next]!;
    }
    if (loop.length > 1) loops.push(loop);
  });
  return loops;
}

/**
 * Moves the start of each segment onto the end of the one before it, closing gaps of rounding size and dropping specks.
 *
 * @param loop - Segments of a closed loop.
 * @returns The same loop without gaps.
 */
function weld(loop: readonly Segment[]): Path {
  const real = loop.filter((s) => gap(s.from, s.to) > SPECK_MM);
  return real.map((s, i) => ({ ...s, from: real[(i + real.length - 1) % real.length]!.to }));
}

/**
 * Keeps the outer boundary of a closed path that crosses itself.
 *
 * @param raw - Closed, mostly anticlockwise path.
 * @returns The outer loop, or null when none closes.
 */
export function outerLoop(raw: readonly Segment[]): Path | null {
  const path = weld(raw);
  const knots = findKnots(path);
  if (knots.length === 0) return path;
  const area = (l: Path): number => signedArea(samplePath(l));
  const best = loopsOf(path, knots).reduce<Path | null>((a, l) => (!a || area(l) > area(a) ? l : a), null);
  return best && weld(best);
}

/**
 * Whether a closed path never crosses itself.
 *
 * @param path - Closed path.
 * @returns False also when the crossings cannot be counted (sides on top of each other).
 */
function isSimple(path: Path): boolean {
  try {
    return selfIntersections(path).length === 0;
  } catch {
    return false;
  }
}

/** A cut line and how it was made. */
export interface CleanOffset {
  /** The closed cut line. */
  readonly path: Path;
  /** `engine` when `offsetPath` was already right, `cleaned` when loops were removed. */
  readonly method: "engine" | "cleaned";
}

/**
 * The cut line of any closed stitch line, whichever way it runs.
 *
 * @param path - Closed stitch line.
 * @param mm - Allowance per segment, all ≥ 0.
 * @param fromEngine - The engine's own cut line, or null when it refused the shape.
 * @returns The cut line in the stitch line's direction, or null when no closed line exists.
 */
export function cleanOffset(
  path: Path,
  mm: readonly number[],
  fromEngine: () => Path | null = () => null,
): CleanOffset | null {
  if (!isClosed(path)) return null;
  const direct = fromEngine();
  if (direct && isSimple(direct)) return { path: direct, method: "engine" };
  const flip = signedArea(samplePath(path)) < 0;
  const ccw = flip ? reversed(path) : path;
  const distances = flip ? [...mm].reverse() : mm;
  for (const nudge of NUDGES_MM) {
    const loop = outerLoop(
      rawOffset(
        ccw,
        distances.map((d, i) => (d === 0 ? 0 : d + nudge * vary(i))),
      ),
    );
    if (loop && isSimple(loop)) return { path: flip ? reversed(loop) : loop, method: "cleaned" };
  }
  return null;
}

/**
 * The same path run backwards.
 *
 * @param path - The path.
 * @returns The reversed path.
 */
function reversed(path: Path): Path {
  return [...path]
    .reverse()
    .map((s) =>
      s.kind === "line"
        ? { kind: "line", from: s.to, to: s.from }
        : { kind: "cubic", from: s.to, c1: s.c2, c2: s.c1, to: s.from },
    );
}
