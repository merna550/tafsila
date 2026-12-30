/** The lengths shown beside the lines while a node is moved, and beside the chosen edge. */
import { nodesToOpenPath, nodesToPath, pieceToCanvas, sideLengthMm } from "@tafsila/pattern-document";
import type { LoneScenePiece } from "@tafsila/engine/viewer";
import type { DocumentNode, DocumentPiece, Point, Segment } from "@tafsila/schemas";
import type { NodeHolder } from "./node-holder";

/** A length with its place. */
export interface LiveLength {
  /** Stable key. */
  readonly key: string;
  /** Middle of the line, on the canvas in mm. */
  readonly at: Point;
  /** The length in mm. */
  readonly mm: number;
}

/** Weight of each handle against an end point, in the middle of a cubic curve. */
const HANDLE_WEIGHT = 3;
/** Sum of the four weights. */
const WEIGHTS = 8;

/**
 * The middle of a side, on its curve.
 *
 * @param side - The side.
 * @returns The point.
 */
function sideMiddle(side: Segment): Point {
  const { from, to } = side;
  if (side.kind === "line") return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const { c1, c2 } = side;
  return {
    x: (from.x + HANDLE_WEIGHT * (c1.x + c2.x) + to.x) / WEIGHTS,
    y: (from.y + HANDLE_WEIGHT * (c1.y + c2.y) + to.y) / WEIGHTS,
  };
}

/**
 * The length of the chosen edge.
 *
 * @param piece - The chosen piece as it is now.
 * @param drawing - Its finished drawing.
 * @param edgeId - The edge.
 * @returns The length, or none while the drawing does not have the edge yet.
 */
export function edgeLength(piece: DocumentPiece, drawing: LoneScenePiece, edgeId: string): LiveLength[] {
  const edge = drawing.edges.find((e) => e.id === edgeId);
  const middle = drawing.edgeMiddles[edgeId];
  if (!edge || !middle) return [];
  return [{ key: edgeId, at: pieceToCanvas(piece.placement, middle), mm: edge.lengthMm }];
}

/**
 * The lengths of the sides at the chosen node: two, or one at the end of an open line.
 *
 * @param holder - The chosen piece or line as it is now.
 * @param nodeId - The node.
 * @returns The lengths.
 */
export function sideLengths({ nodes, placement, shape }: NodeHolder, nodeId: string): LiveLength[] {
  const index = nodes.findIndex((n) => n.id === nodeId);
  if (index < 0) return [];
  const sides = shape === "closed" ? nodesToPath(nodes) : nodesToOpenPath(nodes);
  const before = shape === "closed" ? (index + nodes.length - 1) % nodes.length : index - 1;
  return [before, index].flatMap((i) => {
    const side = sides[i];
    if (!side) return [];
    return [{ key: nodes[i]!.id, at: pieceToCanvas(placement, sideMiddle(side)), mm: sideLengthMm(side) }];
  });
}

/**
 * The length of an open line.
 *
 * @param nodes - Its nodes.
 * @returns The length in mm.
 */
export function lineLengthMm(nodes: readonly DocumentNode[]): number {
  return nodesToOpenPath(nodes).reduce((sum, side) => sum + sideLengthMm(side), 0);
}
