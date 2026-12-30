/** What holds the nodes that are chosen: the outline of a piece, or an open line. The canvas treats both the same. */
import type { NodePath, PathShape, PathTarget, PiecePlacement } from "@tafsila/pattern-document";
import type { PatternDocument } from "@tafsila/schemas";
import type { Selection } from "./types";

/** A piece or a line with its nodes and where they lie. */
export interface NodeHolder extends NodePath {
  /** Names it in a command. */
  readonly target: PathTarget;
  /** Turns the places of its nodes into places on the canvas. */
  readonly placement: PiecePlacement;
  /** Whether the last node joins the first one. */
  readonly shape: PathShape;
}

/** A construction line lies on the canvas itself. */
const ON_CANVAS: PiecePlacement = { x: 0, y: 0, rotationDeg: 0 };

/**
 * Finds the chosen piece or line.
 *
 * @param doc - The document as it is on screen.
 * @param selection - What is chosen.
 * @returns It, or null when neither is chosen.
 */
export function holderOf(doc: PatternDocument, selection: Selection | null): NodeHolder | null {
  if (selection?.pieceId !== undefined) {
    const { pieceId } = selection;
    const piece = doc.pieces.find((p) => p.id === pieceId);
    return piece
      ? { target: { pieceId }, nodes: piece.nodes, placement: piece.placement, shape: "closed" }
      : null;
  }
  const line = doc.lines.find((l) => l.id === selection?.lineId);
  if (!line) return null;
  const placement = doc.pieces.find((p) => p.id === line.pieceId)?.placement ?? ON_CANVAS;
  return { target: { lineId: line.id }, nodes: line.nodes, placement, shape: "open" };
}

/**
 * The piece a new line can belong to: the chosen one, or the one of the chosen internal line.
 *
 * @param doc - The document.
 * @param selection - What is chosen.
 * @returns Its id, or undefined.
 */
export function pieceIdOf(doc: PatternDocument, selection: Selection | null): string | undefined {
  return selection?.pieceId ?? doc.lines.find((line) => line.id === selection?.lineId)?.pieceId;
}

/**
 * The same thing chosen, with another node of it.
 *
 * @param target - The piece or line.
 * @param nodeId - The node, or undefined for none.
 * @returns The selection.
 */
export function selectionOf(target: PathTarget, nodeId?: string): Selection {
  return nodeId === undefined ? target : { ...target, nodeId };
}
