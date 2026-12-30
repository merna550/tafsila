/** Makes the nodes and the piece of a shape drawn on the canvas (FR-EDIT-06). Pure, in canvas millimetres. */
import { bbox, defaultGrainLine, pointInPolygon, samplePath } from "@tafsila/engine/drawing";
import { add, scale, sub } from "@tafsila/engine/subdivide";
import type {
  DocumentEdge,
  DocumentLine,
  DocumentNode,
  DocumentPiece,
  PatternDocument,
  Point,
} from "@tafsila/schemas";
import { freeId } from "./layers";
import { nearestSide } from "./nearest-side";
import { shiftedNode } from "./node-edits";
import { nodesToPath } from "./outline";
import { canvasToPiece } from "./placement";

/** Length of the handles of a quarter circle as a share of the radius: the curve stays within 0.03 % of the circle. */
const CIRCLE_HANDLE_RATIO = 0.5522847498;
/** A handle of a smooth curve is one sixth of the way between the two neighbours (Catmull-Rom). */
const SMOOTH_HANDLE_RATIO = 0.16666666666666666;
/** Smallest area of a piece, in mm²: 1 cm². */
const MIN_PIECE_AREA_MM2 = 100;
/** How far outside its outline a point still counts as on a piece, in mm. */
const ON_PIECE_MM = 0.5;
/** Fewest nodes of a piece with a straight side. */
const MIN_CORNERS = 3;

/**
 * Nodes named in drawing order.
 *
 * @param nodes - Nodes without ids.
 * @returns The nodes with the ids `n0`, `n1`, ….
 */
function named(nodes: readonly Omit<DocumentNode, "id">[]): DocumentNode[] {
  return nodes.map((node, i) => ({ id: `n${i}`, ...node }));
}

/**
 * A rectangle between two opposite corners.
 *
 * @param from - One corner.
 * @param to - The other one.
 * @returns Four corners, clockwise from the top left.
 */
export function rectangleNodes(from: Point, to: Point): DocumentNode[] {
  const { minX, minY, maxX, maxY } = bbox([from, to]);
  const corners = [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: maxX, y: maxY },
    { x: minX, y: maxY },
  ];
  return named(corners.map((at) => ({ at, type: "corner" })));
}

/**
 * A circle from its middle.
 *
 * @param middle - The middle.
 * @param radiusMm - The radius.
 * @returns Four symmetric nodes, clockwise from the top.
 */
export function circleNodes(middle: Point, radiusMm: number): DocumentNode[] {
  const ways = [
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
  ];
  return named(
    ways.map((way) => {
      const at = add(middle, scale(way, radiusMm));
      const handle = scale({ x: -way.y, y: way.x }, radiusMm * CIRCLE_HANDLE_RATIO);
      return { at, in: sub(at, handle), out: add(at, handle), type: "symmetric" };
    }),
  );
}

/**
 * A curve that runs smoothly through points.
 *
 * @param points - The points in drawing order, none on top of the next one.
 * @param shape - `closed` joins the last point to the first one; an open curve has no handles at its ends.
 * @returns One node per point.
 */
export function smoothNodes(points: readonly Point[], shape: "closed" | "open"): DocumentNode[] {
  const count = points.length;
  return named(
    points.map((at, i) => {
      const isEnd = shape === "open" && (i === 0 || i === count - 1);
      const handle = scale(
        sub(points[(i + 1) % count]!, points[(i + count - 1) % count]!),
        SMOOTH_HANDLE_RATIO,
      );
      if (isEnd || (handle.x === 0 && handle.y === 0)) return { at, type: "corner" };
      return { at, in: sub(at, handle), out: add(at, handle), type: "smooth" };
    }),
  );
}

/**
 * Whether a closed line is large enough to be a piece. The triangles from the first point are added without their sign,
 * so a shape that crosses itself is kept: the check of the piece reports it.
 *
 * @param nodes - The nodes.
 * @returns True for 1 cm² or more, and at least 3 nodes, or 2 joined by curves on both sides.
 */
function isLargeEnough(nodes: readonly DocumentNode[]): boolean {
  const path = nodesToPath(nodes);
  if (nodes.length < MIN_CORNERS && path.some((side) => side.kind === "line")) return false;
  const [first, ...rest] = samplePath(path);
  if (!first) return false;
  const twiceArea = rest.slice(1).reduce((sum, point, i) => {
    const [a, b] = [sub(rest[i]!, first), sub(point, first)];
    return sum + Math.abs(a.x * b.y - a.y * b.x);
  }, 0);
  return twiceArea / 2 >= MIN_PIECE_AREA_MM2;
}

/**
 * Makes a piece of a closed line: one edge per side, so each side can have its own allowance; an upright grain line
 * through the middle; cut once from the main fabric. It gets the first free number in its id and name.
 *
 * @param doc - The document it is for.
 * @param nodes - The closed line, on the canvas.
 * @param layerId - The layer it goes on.
 * @returns The piece to give to `add-piece`, or null when the shape is too small.
 */
export function pieceFromNodes(
  doc: PatternDocument,
  nodes: readonly DocumentNode[],
  layerId: string,
): DocumentPiece | null {
  if (!isLargeEnough(nodes)) return null;
  const { minX, minY } = bbox(samplePath(nodesToPath(nodes)));
  const own = nodes.map((node) => shiftedNode(node, { x: -minX, y: -minY }));
  const used = new Set(doc.pieces.flatMap((p) => [p.id, p.name.ar, p.name.en]));
  let number = 1;
  while ([`piece-${number}`, `قطعة ${number}`, `Piece ${number}`].some((text) => used.has(text))) number += 1;
  return {
    id: `piece-${number}`,
    layerId,
    name: { ar: `قطعة ${number}`, en: `Piece ${number}` },
    cut: { quantity: 1, onFold: false, mirror: false, fabric: "main" },
    placement: { x: minX, y: minY, rotationDeg: 0 },
    nodes: own,
    edges: own.map((node, i): DocumentEdge => ({
      id: `e${i}`,
      fromNode: node.id,
      toNode: own[(i + 1) % own.length]!.id,
      kind: "other",
    })),
    notches: [],
    grainLine: defaultGrainLine(nodesToPath(own)),
    darts: [],
    marks: [],
    labels: [],
    bodyLines: [],
  };
}

/**
 * Whether a place is on a piece: inside it, or on its outline.
 *
 * @param piece - The piece.
 * @param at - The place on the canvas.
 * @returns True on the piece.
 */
export function isOnPiece(piece: DocumentPiece, at: Point): boolean {
  const own = canvasToPiece(piece.placement, at);
  return (
    pointInPolygon(own, samplePath(nodesToPath(piece.nodes))) ||
    nearestSide(piece, own).distanceMm <= ON_PIECE_MM
  );
}

/**
 * Makes an open line of drawn nodes. With a piece it is an internal line, in the coordinates of that piece, so it moves
 * and turns with it; without one it is a construction line on the canvas.
 *
 * @param doc - The document it is for.
 * @param nodes - The nodes in drawing order, on the canvas.
 * @param layerId - The layer it goes on.
 * @param piece - The piece it is drawn on, if any.
 * @returns The line to give to `add-line`, with a free id.
 */
export function lineFromNodes(
  doc: PatternDocument,
  nodes: readonly DocumentNode[],
  layerId: string,
  piece: DocumentPiece | undefined,
): DocumentLine {
  const id = freeId("line", new Set(doc.lines.map((line) => line.id)));
  if (!piece) return { id, layerId, nodes: [...nodes] };
  const own = nodes.map((node): DocumentNode => ({
    ...node,
    at: canvasToPiece(piece.placement, node.at),
    ...(node.in ? { in: canvasToPiece(piece.placement, node.in) } : {}),
    ...(node.out ? { out: canvasToPiece(piece.placement, node.out) } : {}),
  }));
  return { id, layerId, pieceId: piece.id, nodes: own };
}
