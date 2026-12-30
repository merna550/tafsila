/** Pure parts of the editor's state: what stays chosen and which pieces must be drawn again. */
import {
  canvasToPiece,
  type EditorCommand,
  type HandleSide,
  isLayerHidden,
  type NodePath,
  type PathTarget,
  type PiecePlacement,
} from "@tafsila/pattern-document";
import type { DocumentLine, DocumentPiece, PatternDocument, Point } from "@tafsila/schemas";
import { holderOf } from "./node-holder";
import type { Selection } from "./types";

/**
 * Whether a chosen node or edge still exists.
 *
 * @param parts - The nodes or edges.
 * @param id - The chosen one, if any.
 * @returns True when nothing is missing.
 */
function isPart(parts: readonly { readonly id: string }[], id: string | undefined): boolean {
  return id === undefined || parts.some((part) => part.id === id);
}

/**
 * Drops what no longer exists or is no longer shown from the selection, for example a node whose insertion was undone.
 *
 * @param doc - The document.
 * @param selection - The selection.
 * @returns The same selection when it is still right, else what is left of it.
 */
export function keepSelection(doc: PatternDocument, selection: Selection | null): Selection | null {
  if (!selection) return null;
  if (selection.guideId !== undefined)
    return doc.guides.some((guide) => guide.id === selection.guideId) ? selection : null;
  const { lineId, pieceId, nodeId, edgeId } = selection;
  const holder: DocumentPiece | DocumentLine | undefined =
    lineId === undefined ? doc.pieces.find((p) => p.id === pieceId) : doc.lines.find((l) => l.id === lineId);
  if (!holder || isLayerHidden(doc, holder.layerId)) return null;
  const edges = "edges" in holder ? holder.edges : [];
  return isPart(holder.nodes, nodeId) && isPart(edges, edgeId) ? selection : wholeOf(selection);
}

/**
 * The selection without its node or edge.
 *
 * @param selection - What is chosen.
 * @returns The whole piece, line or guide.
 */
export function wholeOf(selection: Selection): Selection {
  if (selection.guideId !== undefined) return selection;
  return selection.lineId === undefined ? { pieceId: selection.pieceId } : { lineId: selection.lineId };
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
 * Whether two states of a piece have the same drawing, so the worker need not draw it again; its place on the canvas
 * does not count.
 *
 * @param a - One state; undefined for a piece that is new.
 * @param b - The other one.
 * @returns True for the same drawing.
 */
export function hasSameDrawing(a: DocumentPiece | undefined, b: DocumentPiece): boolean {
  if (a === undefined) return false;
  const isSameShape = a.nodes === b.nodes && a.edges === b.edges && a.darts === b.darts;
  return isSameShape && a.name === b.name && a.cut === b.cut && a.labels === b.labels;
}

/**
 * An id for an inserted node that the piece or line does not have.
 *
 * @param path - The piece or line.
 * @returns The id.
 */
export function newNodeId({ nodes }: NodePath): string {
  const used = new Set(nodes.map((n) => n.id));
  let number = nodes.length;
  while (used.has(`n${number}`)) number += 1;
  return `n${number}`;
}

/**
 * The command that puts a node or one of its handles at a place.
 *
 * @param target - The piece or line, and the node.
 * @param part - `node`, or the handle.
 * @param to - The new place in the coordinates of its piece, or of the canvas for a construction line.
 * @returns The command.
 */
export function moveCommand(
  target: PathTarget & { readonly nodeId: string },
  part: "node" | HandleSide,
  to: Point,
): EditorCommand {
  return part === "node"
    ? { type: "move-node", payload: { ...target, to } }
    : { type: "move-handle", payload: { ...target, side: part, to } };
}

/**
 * A distance on the canvas in the coordinates of a turned piece.
 *
 * @param placement - Where the piece lies.
 * @param by - The distance.
 * @returns The same distance as the piece sees it.
 */
export function ownDistance({ rotationDeg }: PiecePlacement, by: Point): Point {
  return canvasToPiece({ x: 0, y: 0, rotationDeg }, by);
}

/**
 * The command one arrow press gives: it moves the chosen node, or the whole piece, line or guide when no node is chosen.
 *
 * @param doc - The document.
 * @param selection - What is chosen.
 * @param by - The move in mm, on the canvas.
 * @returns The command, or null when nothing is chosen that can move this way.
 */
export function nudgeCommand(
  doc: PatternDocument,
  selection: Selection | null,
  by: Point,
): EditorCommand | null {
  const guide = doc.guides.find((g) => g.id === selection?.guideId);
  if (guide)
    return by[guide.axis] === 0
      ? null
      : { type: "move-guide", payload: { guideId: guide.id, atMm: guide.atMm + by[guide.axis] } };
  const holder = holderOf(doc, selection);
  if (!holder || !selection) return null;
  const { target, placement, nodes } = holder;
  const own = ownDistance(placement, by);
  if (selection.nodeId !== undefined) {
    const { at } = nodes.find((n) => n.id === selection.nodeId)!;
    return moveCommand({ ...target, nodeId: selection.nodeId }, "node", { x: at.x + own.x, y: at.y + own.y });
  }
  if ("lineId" in target) return { type: "move-line", payload: { ...target, by: own } };
  if (selection.edgeId !== undefined) return null;
  return { type: "move-piece", payload: { ...target, to: { x: placement.x + by.x, y: placement.y + by.y } } };
}

/**
 * The command that removes the chosen node, or the whole piece, line or guide.
 *
 * @param selection - What is chosen.
 * @returns The command, or null when nothing or only an edge is chosen.
 */
export function removeCommand(selection: Selection | null): EditorCommand | null {
  if (!selection || selection.edgeId !== undefined) return null;
  const { guideId, lineId, nodeId } = selection;
  if (guideId !== undefined) return { type: "remove-guide", payload: { guideId } };
  const target: PathTarget = lineId === undefined ? { pieceId: selection.pieceId } : { lineId };
  if (nodeId !== undefined) return { type: "remove-node", payload: { ...target, nodeId } };
  return "lineId" in target
    ? { type: "remove-line", payload: target }
    : { type: "remove-piece", payload: target };
}
