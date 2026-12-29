/** The lengths shown beside the lines while a node is moved, and beside the chosen edge. */
import { nodesToPath, pieceToCanvas, sideLengthMm } from "@tafsila/pattern-document";
import type { LoneScenePiece } from "@tafsila/engine/viewer";
import type { DocumentPiece, Point } from "@tafsila/schemas";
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
    const middle = { x: (side.from.x + side.to.x) / 2, y: (side.from.y + side.to.y) / 2 };
    return {
      key: piece.nodes[i]!.id,
      at: pieceToCanvas(piece.placement, middle),
      mm: sideLengthMm(side),
    };
  });
}
