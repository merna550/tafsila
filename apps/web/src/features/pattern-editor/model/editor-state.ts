/** Pure parts of the editor's state: what stays chosen and which pieces must be drawn again. */
import type { DocumentPiece, PatternDocument, Point } from "@tafsila/schemas";
import type { EditorCommand, HandleSide } from "@tafsila/pattern-document";
import type { Selection } from "./types";

/**
 * Drops what no longer exists from the selection, for example a node whose insertion was undone.
 *
 * @param doc - The document.
 * @param selection - The selection.
 * @returns The same selection when it is still right, else what is left of it.
 */
export function keepSelection(doc: PatternDocument, selection: Selection | null): Selection | null {
  if (!selection) return null;
  const piece = doc.pieces.find((p) => p.id === selection.pieceId);
  if (!piece) return null;
  const { nodeId, edgeId } = selection;
  const isWhole =
    (nodeId === undefined || piece.nodes.some((n) => n.id === nodeId)) &&
    (edgeId === undefined || piece.edges.some((e) => e.id === edgeId));
  return isWhole ? selection : { pieceId: piece.id };
}

/**
 * Whether the drawing was changed by hand and no longer is what the design gives. A drawing without a design, such as an
 * imported one, has nothing to differ from.
 *
 * @param doc - The document.
 * @returns True after the first change of a line of an engine pattern.
 */
export function isEditedByHand(doc: PatternDocument): boolean {
  return doc.origin.kind === "engine" && doc.origin.detached;
}

/**
 * Whether the drawing was made by another engine version than its pattern version. The drawing is stored, so what counts
 * is the engine that made it, not the one running now.
 *
 * @param doc - The document.
 * @param engineVersion - The engine that saved the pattern version.
 * @returns True when the lines may differ a little from the pattern version.
 */
export function isDrawnByOtherEngine({ origin }: PatternDocument, engineVersion: string): boolean {
  return origin.kind === "engine" && origin.engineVersion !== engineVersion;
}

/**
 * Whether two states of a piece have the same lines, so the worker need not draw it again; its place on the canvas
 * does not count.
 *
 * @param a - One state.
 * @param b - The other one.
 * @returns True for the same drawing.
 */
export function hasSameLines(a: DocumentPiece, b: DocumentPiece): boolean {
  return a.nodes === b.nodes && a.edges === b.edges && a.darts === b.darts;
}

/**
 * The pieces as they are on screen: the one under a drag as it is now.
 *
 * @param doc - The document.
 * @param draft - The drag, if any.
 * @returns The pieces in drawing order.
 */
export function shownPieces(
  doc: PatternDocument,
  draft: { readonly piece: DocumentPiece } | null,
): readonly DocumentPiece[] {
  return draft ? doc.pieces.map((piece) => (piece.id === draft.piece.id ? draft.piece : piece)) : doc.pieces;
}

/**
 * An id for an inserted node that the piece does not have.
 *
 * @param piece - The piece.
 * @returns The id.
 */
export function newNodeId(piece: DocumentPiece): string {
  const used = new Set(piece.nodes.map((n) => n.id));
  let number = piece.nodes.length;
  while (used.has(`n${number}`)) number += 1;
  return `n${number}`;
}

/**
 * The command that puts a node or one of its handles at a place.
 *
 * @param target - The piece and the node.
 * @param part - `node`, or the handle.
 * @param to - The new place in piece coordinates.
 * @returns The command.
 */
export function moveCommand(
  target: { readonly pieceId: string; readonly nodeId: string },
  part: "node" | HandleSide,
  to: Point,
): EditorCommand {
  return part === "node"
    ? { type: "move-node", payload: { ...target, to } }
    : { type: "move-handle", payload: { ...target, side: part, to } };
}

/**
 * The command one arrow press gives: it moves the chosen node, or the whole piece when no node is chosen.
 *
 * @param doc - The document.
 * @param selection - What is chosen.
 * @param by - The move in mm.
 * @returns The command, or null when nothing is chosen.
 */
export function nudgeCommand(
  doc: PatternDocument,
  selection: Selection | null,
  by: Point,
): EditorCommand | null {
  const piece = doc.pieces.find((p) => p.id === selection?.pieceId);
  if (!piece || !selection) return null;
  const { x, y } = piece.placement;
  if (selection.nodeId === undefined) {
    if (selection.edgeId !== undefined) return null;
    return { type: "move-piece", payload: { pieceId: piece.id, to: { x: x + by.x, y: y + by.y } } };
  }
  const at = piece.nodes.find((n) => n.id === selection.nodeId)!.at;
  const target = { pieceId: piece.id, nodeId: selection.nodeId };
  return moveCommand(target, "node", { x: at.x + by.x, y: at.y + by.y });
}
