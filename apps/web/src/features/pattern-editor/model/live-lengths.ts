/** The lengths shown beside the lines while a node is moved, and beside the chosen edge. */
import { nodesToPath, pieceToCanvas, sideLengthMm } from "@tafsila/pattern-document";
import type { LoneScenePiece } from "@tafsila/engine/viewer";
import type { DocumentPiece, Point, Segment } from "@tafsila/schemas";
import type { Selection } from "./types";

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
 * The lengths to show: the two sides at the chosen node, or the chosen edge.
 *
 * @param piece - The chosen piece as it is now.
 * @param drawing - Its finished drawing.
 * @param selection - What is chosen.
 * @returns Zero, one or two lengths.
 */
export function liveLengths(
  piece: DocumentPiece,
  drawing: LoneScenePiece,
  { nodeId, edgeId }: Selection,
): LiveLength[] {
  if (edgeId !== undefined) {
    const edge = drawing.edges.find((e) => e.id === edgeId);
    const middle = drawing.edgeMiddles[edgeId];
    if (!edge || !middle) return [];
    return [{ key: edgeId, at: pieceToCanvas(piece.placement, middle), mm: edge.lengthMm }];
  }
  const index = piece.nodes.findIndex((n) => n.id === nodeId);
  if (index < 0) return [];
  const count = piece.nodes.length;
  const sides = nodesToPath(piece.nodes);
  return [(index + count - 1) % count, index].map((i) => {
    const side = sides[i]!;
    return {
      key: piece.nodes[i]!.id,
      at: pieceToCanvas(piece.placement, sideMiddle(side)),
      mm: sideLengthMm(side),
    };
  });
}
