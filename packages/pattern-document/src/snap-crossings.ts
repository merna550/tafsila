/**
 * Crossings near the pointer (FR-EDIT-03, FR-EDIT-06). Only sides whose box touches the pointer are compared, and only
 * their part near it, so a large drawing costs no more than a small one.
 */
import { bbox, bboxOverlap, type BBox, intersectSegments } from "@tafsila/engine/drawing";
import { subdivideCubic } from "@tafsila/engine/subdivide";
import type { DocumentGuide, Point, Segment } from "@tafsila/schemas";

/** A curved side. */
type Cubic = Extract<Segment, { kind: "cubic" }>;

/** Halvings while looking for the near part of a curve: parts of 5 mm on a curve of 30 cm. */
const CLIP_DEPTH = 6;
/** How far a guide is drawn past the pointer, in radii; enough to cross everything near it. */
const GUIDE_REACH = 2;

/**
 * A curve cut in two.
 *
 * @param curve - The curve.
 * @param t - Where, from 0 to 1.
 * @returns The part before and the part after.
 */
function cutAt(curve: Cubic, t: number): [Cubic, Cubic] {
  const { ab, abc, mid, bcd, cd } = subdivideCubic(curve, t);
  return [
    { kind: "cubic", from: curve.from, c1: ab, c2: abc, to: mid },
    { kind: "cubic", from: mid, c1: bcd, c2: cd, to: curve.to },
  ];
}

/**
 * The box around the points that make a side; the side never leaves it.
 *
 * @param side - The side.
 * @returns The box.
 */
function boxOf(side: Segment): BBox {
  return bbox(side.kind === "line" ? [side.from, side.to] : [side.from, side.c1, side.c2, side.to]);
}

/** Where a part of a curve starts and ends, from 0 to 1. */
type Range = readonly [from: number, to: number];

/**
 * The stretch of a curve that covers everything of it inside a box, found by halving.
 *
 * @param curve - The curve, or a part of it.
 * @param near - The box.
 * @param range - Where that part lies on the whole curve.
 * @param depth - Halvings left.
 * @returns The stretch, or null when the curve does not come near.
 */
function nearRange(curve: Cubic, near: BBox, range: Range = [0, 1], depth = CLIP_DEPTH): Range | null {
  if (!bboxOverlap(boxOf(curve), near)) return null;
  if (depth === 0) return range;
  const [before, after] = cutAt(curve, 1 / 2);
  const middle = (range[0] + range[1]) / 2;
  const first = nearRange(before, near, [range[0], middle], depth - 1);
  const second = nearRange(after, near, [middle, range[1]], depth - 1);
  return first && second ? [first[0], second[1]] : (first ?? second);
}

/**
 * The part of a curve near the pointer. Cutting the curve first keeps two curves that lie on each other cheap:
 * comparing them whole takes 30 ms before it fails.
 *
 * @param curve - The curve.
 * @param near - The box around the pointer.
 * @returns The part, or null when the curve does not come near.
 */
function nearPart(curve: Cubic, near: BBox): Cubic | null {
  const range = nearRange(curve, near);
  if (!range) return null;
  const [from, to] = range;
  return cutAt(cutAt(curve, to)[0], from / to)[1];
}

/**
 * The part of a side near the pointer.
 *
 * @param side - The side.
 * @param near - The box around the pointer.
 * @returns A list with the part, or an empty list.
 */
function clipped(side: Segment, near: BBox): Segment[] {
  if (side.kind === "line") return bboxOverlap(boxOf(side), near) ? [side] : [];
  const part = nearPart(side, near);
  return part ? [part] : [];
}

/**
 * Where two sides cross. Two curves that lie on each other cross nowhere in particular: the engine throws, and the pair
 * is left out.
 *
 * @param first - One side.
 * @param second - The other side.
 * @returns The crossings.
 */
function crossingsOf(first: Segment, second: Segment): Point[] {
  try {
    return intersectSegments(first, second).map((crossing) => crossing.point);
  } catch {
    return [];
  }
}

/**
 * The crossings of sides and guides near a point.
 *
 * @param sides - Sides on the canvas.
 * @param guides - Guides of the canvas.
 * @param query - The point and the radius.
 * @param query.at - The point.
 * @param query.radiusMm - How near counts.
 * @returns Crossings of what comes near; some of them can lie outside the radius.
 */
export function crossingsNear(
  sides: readonly Segment[],
  guides: readonly DocumentGuide[],
  { at, radiusMm }: { readonly at: Point; readonly radiusMm: number },
): Point[] {
  const near = {
    minX: at.x - radiusMm,
    minY: at.y - radiusMm,
    maxX: at.x + radiusMm,
    maxY: at.y + radiusMm,
  };
  const reach = GUIDE_REACH * radiusMm;
  const guideSides = guides.map(({ axis, atMm }): Segment =>
    axis === "x"
      ? { kind: "line", from: { x: atMm, y: at.y - reach }, to: { x: atMm, y: at.y + reach } }
      : { kind: "line", from: { x: at.x - reach, y: atMm }, to: { x: at.x + reach, y: atMm } },
  );
  const parts = [...sides, ...guideSides].flatMap((side) => clipped(side, near));
  return parts.flatMap((first, i) => parts.slice(i + 1).flatMap((second) => crossingsOf(first, second)));
}
