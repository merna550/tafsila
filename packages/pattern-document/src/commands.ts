/**
 * Editing commands (FR-EDIT-01): each edit is plain data applied by one pure function, so a list of them can be stored
 * or replayed. One drag is one command.
 */
import {
  isWithinDocumentRange,
  PATTERN_DOCUMENT_MAX_NODES,
  type DocumentNodeType,
  type DocumentPiece,
  type PatternDocument,
  type Point,
} from "@tafsila/schemas";
import {
  type HandleSide,
  insertNode,
  moveHandle,
  moveNode,
  type NodeInsertion,
  removeNode,
  setNodeType,
} from "./node-edits";

/** The node a command changes. */
interface NodeTarget {
  /** Its piece. */
  readonly pieceId: string;
  /** The node. */
  readonly nodeId: string;
}

/** Every edit of a document. Positions are in piece coordinates, in mm, except where a piece lies on the canvas. */
export type EditorCommand =
  | {
      readonly type: "move-piece";
      /** `to` is the new placement on the canvas; the drawing of the piece does not change. */
      readonly payload: { readonly pieceId: string; readonly to: Point };
    }
  | { readonly type: "move-node"; readonly payload: NodeTarget & { readonly to: Point } }
  | {
      readonly type: "move-handle";
      readonly payload: NodeTarget & { readonly side: HandleSide; readonly to: Point };
    }
  | { readonly type: "insert-node"; readonly payload: NodeInsertion & { readonly pieceId: string } }
  | { readonly type: "remove-node"; readonly payload: NodeTarget }
  | {
      readonly type: "set-node-type";
      readonly payload: NodeTarget & { readonly nodeType: DocumentNodeType };
    }
  | {
      readonly type: "set-edge-allowance";
      /** `mm: null` goes back to the document setting. */
      readonly payload: { readonly pieceId: string; readonly edgeId: string; readonly mm: number | null };
    };

/**
 * Sets or clears the own allowance of one edge.
 *
 * @param piece - The piece.
 * @param edgeId - The edge.
 * @param mm - The allowance, or null to follow the document setting.
 * @returns The new piece; the same one for an unknown edge, a negative number or no change.
 */
function setEdgeAllowance(piece: DocumentPiece, edgeId: string, mm: number | null): DocumentPiece {
  const index = piece.edges.findIndex((e) => e.id === edgeId);
  const edge = piece.edges[index];
  const next = mm ?? undefined;
  if (!edge || edge.seamAllowanceMm === next || (next !== undefined && next < 0)) return piece;
  const changed = { ...edge, seamAllowanceMm: next };
  if (next === undefined) delete changed.seamAllowanceMm;
  return { ...piece, edges: piece.edges.with(index, changed) };
}

/**
 * Moves a piece on the canvas.
 *
 * @param piece - The piece.
 * @param to - Its new place, in mm.
 * @returns The new piece; the same one for no change or a place that is not a number.
 */
function movePiece(piece: DocumentPiece, to: Point): DocumentPiece {
  const { x, y } = piece.placement;
  if (!Number.isFinite(to.x) || !Number.isFinite(to.y) || (to.x === x && to.y === y)) return piece;
  return { ...piece, placement: { ...piece.placement, x: to.x, y: to.y } };
}

/** Commands that leave the drawing of an engine pattern as it was designed. */
const KEEPS_DESIGN: ReadonlySet<EditorCommand["type"]> = new Set(["set-edge-allowance", "move-piece"]);

/**
 * Applies a command to the piece it names.
 *
 * @param piece - The piece.
 * @param command - The command.
 * @returns The new piece, or the same object when nothing changed.
 */
function applyToPiece(piece: DocumentPiece, command: EditorCommand): DocumentPiece {
  switch (command.type) {
    case "move-piece":
      return movePiece(piece, command.payload.to);
    case "move-node":
      return moveNode(piece, command.payload.nodeId, command.payload.to);
    case "move-handle":
      return moveHandle(piece, command.payload.nodeId, command.payload.side, command.payload.to);
    case "insert-node":
      return insertNode(piece, command.payload);
    case "remove-node":
      return removeNode(piece, command.payload.nodeId);
    case "set-node-type":
      return setNodeType(piece, command.payload.nodeId, command.payload.nodeType);
    case "set-edge-allowance":
      return setEdgeAllowance(piece, command.payload.edgeId, command.payload.mm);
  }
}

/**
 * The origin after a command: a geometry edit cuts the link of an engine document to its design (FR-EDIT-02); an
 * allowance does not, because it is a setting and not part of the design, nor does the place of a piece on the canvas.
 *
 * @param origin - The origin before.
 * @param command - The command.
 * @returns The origin after.
 */
function originAfter(origin: PatternDocument["origin"], command: EditorCommand): PatternDocument["origin"] {
  if (origin.kind !== "engine" || origin.detached || KEEPS_DESIGN.has(command.type)) return origin;
  return { ...origin, detached: true };
}

/**
 * Applies a command to a document. Pure: the input is never changed, and unchanged pieces are shared.
 *
 * @param doc - A valid document.
 * @param command - The command.
 * @returns The new valid document, or the same object when the command changed nothing or was refused.
 */
export function applyCommand(doc: PatternDocument, command: EditorCommand): PatternDocument {
  const index = doc.pieces.findIndex((p) => p.id === command.payload.pieceId);
  const before = doc.pieces[index];
  if (!before) return doc;
  const after = applyToPiece(before, command);
  if (after === before || !isWithinDocumentRange([after.nodes, after.edges, after.darts])) return doc;
  const pieces = doc.pieces.with(index, after);
  if (pieces.reduce((sum, p) => sum + p.nodes.length, 0) > PATTERN_DOCUMENT_MAX_NODES) return doc;
  return { ...doc, origin: originAfter(doc.origin, command), pieces };
}
