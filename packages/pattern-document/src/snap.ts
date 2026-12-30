/**
 * Snapping while a node is dragged or drawn (FR-EDIT-03, FR-EDIT-06): finds what a canvas point is close to. Pure, in canvas millimetres, so
 * the page only turns its radius in pixels into mm.
 */
import { distance, lerp, samePoint } from "@tafsila/engine/subdivide";
import type { DocumentGuide, PatternDocument, Point } from "@tafsila/schemas";
import { crossingsNear } from "./snap-crossings";
import { type SnapPath, sidesOf, snapPaths } from "./snap-paths";

/**
 * What a point snapped to. `align` is level or upright with a node, parallel or perpendicular to the last side drawn, or
 * on a guide of the canvas.
 */
export type SnapKind = "point" | "intersection" | "middle" | "align" | "grid";

/** A helping line to the point: from the node it is level or upright with, or from the last point drawn. */
export interface SnapGuide {
  /** That node or point, on the canvas. */
  readonly from: Point;
  /** The snapped point. */
  readonly to: Point;
}

/** The result of a snap. */
export interface Snap {
  /** What was found. */
  readonly kind: SnapKind;
  /** The exact place, on the canvas in mm. */
  readonly at: Point;
  /** One or two helping lines for `align`, else none. */
  readonly guides: readonly SnapGuide[];
  /** The guide of the canvas the point lies on, for `align`. */
  readonly guideId?: string;
}

/** The last point of a line being drawn. */
export interface DrawnFrom {
  /** The point, on the canvas in mm. */
  readonly at: Point;
  /** Direction of the side that ends there, in degrees; absent for the first point. */
  readonly sideDeg?: number;
}

/** What is being moved and how close counts. */
export interface SnapQuery {
  /** The piece of the moved node, or the piece an internal line is drawn on: its nodes give the alignments. */
  readonly pieceId?: string;
  /** The open line of the moved node, instead of a piece. */
  readonly lineId?: string;
  /**
   * The moved node, absent while drawing; it never snaps to itself or its neighbours, which would leave a side without
   * length.
   */
  readonly nodeId?: string;
  /** The last point drawn, while drawing. */
  readonly from?: DrawnFrom;
  /** Earlier points of the line being drawn, on the canvas: the next one can be level or upright with them. */
  readonly drawn?: readonly Point[];
  /** Where the pointer is, on the canvas in mm. */
  readonly at: Point;
  /** How close counts, in mm. */
  readonly radiusMm: number;
  /** Grid spacing in mm, or null when snapping to the grid is off. */
  readonly gridMm: number | null;
  /** Pieces that are hidden on this visit, and so not snapped to with their lines. A hidden layer never is. */
  readonly hidden?: ReadonlySet<string>;
}

/** Half way along a side. */
const MIDDLE = 0.5;
/** Degrees in half a turn and in a right angle. */
const HALF_TURN_DEG = 180;
const RIGHT_ANGLE_DEG = 90;
/** Steps of the direction while Shift is held. */
const LOCK_STEP_DEG = 45;

/**
 * The nearest of some points within a radius.
 *
 * @param points - Candidates.
 * @param at - The point.
 * @param radiusMm - Largest distance.
 * @returns The nearest, or undefined.
 */
function nearest(points: readonly Point[], at: Point, radiusMm: number): Point | undefined {
  let best: Point | undefined;
  let bestMm = radiusMm;
  for (const point of points) {
    const mm = distance(point, at);
    if (mm <= bestMm) [best, bestMm] = [point, mm];
  }
  return best;
}

/**
 * The middles of the straight sides that do not touch the moved node.
 *
 * @param path - An outline or open line.
 * @returns The middles on the canvas.
 */
function middlesOf(path: SnapPath): Point[] {
  return sidesOf(path).flatMap((side) => (side.kind === "line" ? [lerp(side.from, side.to, MIDDLE)] : []));
}

/**
 * The peer closest to a point along one axis.
 *
 * @param peers - Nodes of the same piece or line.
 * @param at - The point.
 * @param axis - `x` for upright, `y` for level.
 * @param radiusMm - Largest distance along the axis.
 * @returns The peer, or undefined.
 */
function nearestAlong(
  peers: readonly Point[],
  at: Point,
  axis: "x" | "y",
  radiusMm: number,
): Point | undefined {
  const other = axis === "x" ? "y" : "x";
  /**
   * Distance along the axis first, then along the other one, so the guide goes to the nearer of two equal nodes.
   *
   * @param p - A peer.
   * @returns The two distances.
   */
  const gaps = (p: Point): [number, number] => [Math.abs(p[axis] - at[axis]), Math.abs(p[other] - at[other])];
  return peers
    .filter((p) => gaps(p)[0] <= radiusMm)
    .sort((a, b) => gaps(a)[0] - gaps(b)[0] || gaps(a)[1] - gaps(b)[1])[0];
}

/**
 * Lines a point up with nodes of the same piece or line.
 *
 * @param peers - Nodes of the same piece or line.
 * @param query - The point and the radius.
 * @returns The snap with one or two helping lines, or undefined.
 */
function alignment(peers: readonly Point[], { at, radiusMm }: SnapQuery): Snap | undefined {
  const upright = nearestAlong(peers, at, "x", radiusMm);
  const level = nearestAlong(peers, at, "y", radiusMm);
  if (!upright && !level) return undefined;
  const to = { x: upright?.x ?? at.x, y: level?.y ?? at.y };
  const guides = [upright, level].flatMap((from) => (from ? [{ from, to }] : []));
  return { kind: "align", at: to, guides };
}

/**
 * The foot of a point on a line through another point.
 *
 * @param from - A point of the line.
 * @param deg - The direction of the line, in degrees.
 * @param at - The point.
 * @returns The foot, and how far it lies from `from`; negative behind it.
 */
function footOn(from: Point, deg: number, at: Point): { readonly foot: Point; readonly alongMm: number } {
  const angle = (deg * Math.PI) / HALF_TURN_DEG;
  const [x, y] = [Math.cos(angle), Math.sin(angle)];
  const alongMm = (at.x - from.x) * x + (at.y - from.y) * y;
  return { foot: { x: from.x + x * alongMm, y: from.y + y * alongMm }, alongMm };
}

/**
 * Puts the next side parallel or perpendicular to the one that ends at the last point drawn.
 *
 * @param query - The point, the radius and the last point.
 * @returns The snap with one helping line, or undefined; also undefined close to the last point, where every direction
 * is near.
 */
function direction({ at, radiusMm, from }: SnapQuery): Snap | undefined {
  if (from?.sideDeg === undefined) return undefined;
  const feet = [from.sideDeg, from.sideDeg + RIGHT_ANGLE_DEG]
    .map((deg) => footOn(from.at, deg, at))
    .filter(({ alongMm }) => Math.abs(alongMm) > radiusMm);
  const foot = nearest(
    feet.map((f) => f.foot),
    at,
    radiusMm,
  );
  return foot && { kind: "align", at: foot, guides: [{ from: from.at, to: foot }] };
}

/**
 * Puts a point on the nearest guide of the canvas.
 *
 * @param guides - The guides.
 * @param query - The point and the radius.
 * @returns The snap with the id of the guide, or undefined.
 */
function onGuide(guides: readonly DocumentGuide[], { at, radiusMm }: SnapQuery): Snap | undefined {
  const [guide] = guides
    .filter(({ axis, atMm }) => Math.abs(atMm - at[axis]) <= radiusMm)
    .toSorted((a, b) => Math.abs(a.atMm - at[a.axis]) - Math.abs(b.atMm - at[b.axis]));
  return guide && { kind: "align", at: { ...at, [guide.axis]: guide.atMm }, guides: [], guideId: guide.id };
}

/**
 * The nearer of an alignment with nodes and a direction from the last point drawn.
 *
 * @param paths - What can be snapped to.
 * @param query - The point, the radius and the last point.
 * @returns The snap, or undefined.
 */
function alignmentOrDirection(paths: readonly SnapPath[], query: SnapQuery): Snap | undefined {
  const own = paths.find((path) => path.isOwn);
  const peers = own ? own.nodes.filter((_, i) => i !== own.moved).map((n) => n.at) : [];
  const aligned = alignment(
    [...peers, ...(query.drawn ?? []), ...(query.from ? [query.from.at] : [])],
    query,
  );
  const directed = direction(query);
  if (!aligned || !directed) return aligned ?? directed;
  return distance(directed.at, query.at) < distance(aligned.at, query.at) ? directed : aligned;
}

/**
 * The nearest exact point: a node, then a crossing, then the middle of a side.
 *
 * @param paths - What can be snapped to.
 * @param guides - Guides of the canvas.
 * @param query - The point and the radius.
 * @returns The snap, or undefined.
 */
function exactPoint(
  paths: readonly SnapPath[],
  guides: readonly DocumentGuide[],
  query: SnapQuery,
): Snap | undefined {
  const { at, radiusMm } = query;
  const point = nearest(
    paths.flatMap(({ nodes, touching }) => nodes.filter((_, i) => !touching.has(i)).map((n) => n.at)),
    at,
    radiusMm,
  );
  if (point) return { kind: "point", at: point, guides: [] };
  const neighbours = paths.flatMap(({ nodes, touching }) => [...touching].map((i) => nodes[i]!.at));
  const crossings = crossingsNear(paths.flatMap(sidesOf), guides, query).filter(
    (crossing) => !neighbours.some((neighbour) => samePoint(crossing, neighbour)),
  );
  const crossing = nearest(crossings, at, radiusMm);
  if (crossing) return { kind: "intersection", at: crossing, guides: [] };
  const middle = nearest(paths.flatMap(middlesOf), at, radiusMm);
  return middle && { kind: "middle", at: middle, guides: [] };
}

/**
 * Finds what a point is close to, in this order: a node, a crossing, the middle of a side, an alignment or direction, a
 * guide, the grid. The order wins over the distance: a sign that jumps between a point and a grid line one millimetre
 * away cannot be aimed.
 *
 * @param doc - The document.
 * @param query - What moves or is drawn, the place and the radius.
 * @returns The snap, or null when nothing is close or the place is not a number.
 */
export function snapPoint(doc: PatternDocument, query: SnapQuery): Snap | null {
  const { at, radiusMm, gridMm } = query;
  if (!Number.isFinite(at.x) || !Number.isFinite(at.y)) return null;
  const paths = snapPaths(doc, query);
  const snap =
    exactPoint(paths, doc.guides, query) ?? alignmentOrDirection(paths, query) ?? onGuide(doc.guides, query);
  if (snap || gridMm === null) return snap ?? null;
  const grid = { x: Math.round(at.x / gridMm) * gridMm, y: Math.round(at.y / gridMm) * gridMm };
  return distance(grid, at) <= radiusMm ? { kind: "grid", at: grid, guides: [] } : null;
}

/**
 * Keeps the direction from the last point to equal steps: 45 degrees while Shift is held, or the step of a switch.
 *
 * @param from - The last point drawn.
 * @param at - The pointer.
 * @param stepDeg - The step in degrees.
 * @returns The place on the nearest of these directions that is closest to the pointer.
 */
export function lockDirection(from: Point, at: Point, stepDeg: number = LOCK_STEP_DEG): Point {
  const deg = (Math.atan2(at.y - from.y, at.x - from.x) * HALF_TURN_DEG) / Math.PI;
  return footOn(from, Math.round(deg / stepDeg) * stepDeg, at).foot;
}
