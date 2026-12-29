/**
 * Snapping while a node is dragged (FR-EDIT-03): finds what a canvas point is close to. Pure, in canvas millimetres, so
 * the page only turns its radius in pixels into mm.
 */
import { distance, lerp } from "@tafsila/engine/subdivide";
import type { DocumentPiece, PatternDocument, Point } from "@tafsila/schemas";
import { pieceToCanvas } from "./placement";

/**
 * What a point snapped to. `intersection` needs guide lines, which arrive with the drawing tools (P2a); its sign is
 * already drawn.
 */
export type SnapKind = "point" | "intersection" | "middle" | "align" | "grid";

/** A guide from the node the point is level or upright with. */
export interface SnapGuide {
  /** The other node, on the canvas. */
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
  /** One or two guides for `align`, else none. */
  readonly guides: readonly SnapGuide[];
}

/** What is being moved and how close counts. */
export interface SnapQuery {
  /** The piece of the moved node. */
  readonly pieceId: string;
  /** The moved node; it never snaps to itself or its two neighbours, which would leave a side without length. */
  readonly nodeId: string;
  /** Where the pointer is, on the canvas in mm. */
  readonly at: Point;
  /** How close counts, in mm. */
  readonly radiusMm: number;
  /** Grid spacing in mm, or null when snapping to the grid is off. */
  readonly gridMm: number | null;
  /** Pieces that are hidden, and so not snapped to. */
  readonly hidden?: ReadonlySet<string>;
}

/** Half way along a side. */
const MIDDLE = 0.5;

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

/** The candidates of one document for one moved node. */
interface Candidates {
  /** Nodes that can be snapped to. */
  readonly points: readonly Point[];
  /** Middles of straight sides. */
  readonly middles: readonly Point[];
  /** Nodes of the same piece, for level and upright alignment. */
  readonly peers: readonly Point[];
}

/**
 * The nodes and side middles of one piece, without the moved node and what touches it.
 *
 * @param piece - The piece.
 * @param movedId - The moved node, or null when it is in another piece.
 * @returns The candidates on the canvas; `peers` holds every node but the moved one.
 */
function candidatesOf(piece: DocumentPiece, movedId: string | null): Candidates {
  const count = piece.nodes.length;
  const moved = movedId === null ? -1 : piece.nodes.findIndex((n) => n.id === movedId);
  const canvas = piece.nodes.map((n) => pieceToCanvas(piece.placement, n.at));
  /**
   * Whether a node is the moved one or next to it.
   *
   * @param i - Index of the node.
   * @returns True when it cannot be snapped to.
   */
  const touches = (i: number): boolean =>
    moved >= 0 && [moved, (moved + 1) % count, (moved + count - 1) % count].includes(i);
  const middles = piece.nodes.flatMap((node, i) => {
    const next = (i + 1) % count;
    const isStraight = !node.out && !piece.nodes[next]!.in;
    return isStraight && i !== moved && next !== moved ? [lerp(canvas[i]!, canvas[next]!, MIDDLE)] : [];
  });
  return {
    points: canvas.filter((_, i) => !touches(i)),
    middles,
    peers: canvas.filter((_, i) => i !== moved),
  };
}

/**
 * The peer closest to a point along one axis.
 *
 * @param peers - Nodes of the same piece.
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
 * Lines a point up with nodes of the same piece.
 *
 * @param peers - Nodes of the same piece.
 * @param query - The point and the radius.
 * @returns The snap with one or two guides, or null.
 */
function alignment(peers: readonly Point[], { at, radiusMm }: SnapQuery): Snap | null {
  const upright = nearestAlong(peers, at, "x", radiusMm);
  const level = nearestAlong(peers, at, "y", radiusMm);
  if (!upright && !level) return null;
  const to = { x: upright?.x ?? at.x, y: level?.y ?? at.y };
  const guides = [upright, level].flatMap((from) => (from ? [{ from, to }] : []));
  return { kind: "align", at: to, guides };
}

/**
 * Finds what a point is close to. A node wins over the middle of a side, that over an alignment, that over the grid,
 * whatever is nearer: a sign that jumps between a point and a grid line one millimetre away cannot be aimed.
 *
 * @param doc - The document.
 * @param query - The moved node, the place and the radius.
 * @returns The snap, or null when nothing is close or the place is not a number.
 */
export function snapPoint(doc: PatternDocument, query: SnapQuery): Snap | null {
  const { at, radiusMm, gridMm, hidden } = query;
  if (!Number.isFinite(at.x) || !Number.isFinite(at.y)) return null;
  const all = doc.pieces
    .filter((piece) => !hidden?.has(piece.id))
    .map((piece) => candidatesOf(piece, piece.id === query.pieceId ? query.nodeId : null));
  const point = nearest(
    all.flatMap((c) => c.points),
    at,
    radiusMm,
  );
  if (point) return { kind: "point", at: point, guides: [] };
  const middle = nearest(
    all.flatMap((c) => c.middles),
    at,
    radiusMm,
  );
  if (middle) return { kind: "middle", at: middle, guides: [] };
  const own = doc.pieces.find((piece) => piece.id === query.pieceId);
  const aligned = own ? alignment(candidatesOf(own, query.nodeId).peers, query) : null;
  if (aligned || gridMm === null) return aligned;
  const grid = { x: Math.round(at.x / gridMm) * gridMm, y: Math.round(at.y / gridMm) * gridMm };
  return distance(grid, at) <= radiusMm ? { kind: "grid", at: grid, guides: [] } : null;
}
