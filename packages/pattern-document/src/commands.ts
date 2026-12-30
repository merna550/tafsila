/**
 * Editing commands (FR-EDIT-01): each edit is plain data applied by one pure function, so a list of them can be stored
 * or replayed. One drag and one finished shape is one command.
 */
import {
  documentNodeCount,
  type DocumentLine,
  type DocumentPiece,
  isWithinDocumentRange,
  PATTERN_DOCUMENT_MAX_NODES,
  type PatternDocument,
  patternDocumentSchema,
} from "@tafsila/schemas";
import type { CommandPayloads, CommandType, EditorCommand, PathTarget } from "./command-types";
import { addLayer, removeLayer, setLayer, updateLayer } from "./layer-edits";
import { hasLayerOfKind, isLocked } from "./layers";
import {
  insertNode,
  moveHandle,
  moveNode,
  type NodePath,
  type PathShape,
  removeNode,
  setNodeType,
  shiftedNode,
  withDartsMoved,
} from "./node-edits";
import { movePiece, rotatePiece, setEdgeAllowance, setPieceInfo } from "./piece-edits";

export type * from "./command-types";

/** Changes a piece or a line and returns it; the same object means that nothing changed. */
type PathEdit = <T extends NodePath>(path: T, shape: PathShape) => T;

/**
 * Changes one piece.
 *
 * @param doc - The document.
 * @param pieceId - The piece.
 * @param edit - Returns the new piece, or the same one when nothing changed.
 * @returns The document; the same one when nothing changed or a number or the number of nodes became too large.
 */
function changePiece(
  doc: PatternDocument,
  pieceId: string,
  edit: (piece: DocumentPiece) => DocumentPiece,
): PatternDocument {
  const index = doc.pieces.findIndex((p) => p.id === pieceId);
  const before = doc.pieces[index];
  if (!before) return doc;
  const after = edit(before);
  if (after === before || !isWithinDocumentRange([after.nodes, after.edges, after.darts])) return doc;
  const next = { ...doc, pieces: doc.pieces.with(index, after) };
  return documentNodeCount(next) > PATTERN_DOCUMENT_MAX_NODES ? doc : next;
}

/**
 * Whether the nodes of a line can be stored: within the limit of its piece, or any number for a construction line, which
 * lies on the canvas.
 *
 * @param line - The line.
 * @returns True when every coordinate is allowed.
 */
function hasStorableNodes({ pieceId, nodes }: DocumentLine): boolean {
  if (pieceId !== undefined) return isWithinDocumentRange(nodes);
  return nodes.every((n) =>
    [n.at, n.in, n.out].every((p) => !p || (Number.isFinite(p.x) && Number.isFinite(p.y))),
  );
}

/**
 * Changes one open line.
 *
 * @param doc - The document.
 * @param lineId - The line.
 * @param edit - Returns the new line, or the same one when nothing changed.
 * @returns The document; the same one when nothing changed or a number or the number of nodes became too large.
 */
function changeLine(
  doc: PatternDocument,
  lineId: string,
  edit: (line: DocumentLine) => DocumentLine,
): PatternDocument {
  const index = doc.lines.findIndex((l) => l.id === lineId);
  const before = doc.lines[index];
  if (!before) return doc;
  const after = edit(before);
  if (after === before || !hasStorableNodes(after)) return doc;
  const next = { ...doc, lines: doc.lines.with(index, after) };
  return documentNodeCount(next) > PATTERN_DOCUMENT_MAX_NODES ? doc : next;
}

/**
 * Changes the nodes of a piece or of an open line.
 *
 * @param doc - The document.
 * @param target - The piece or line.
 * @param edit - The change of its nodes.
 * @returns The document.
 */
function changePath(doc: PatternDocument, target: PathTarget, edit: PathEdit): PatternDocument {
  return "lineId" in target
    ? changeLine(doc, target.lineId, (line) => edit(line, "open"))
    : changePiece(doc, target.pieceId, (piece) => edit(piece, "closed"));
}

/**
 * Adds a piece or a line that came ready made, after checking the whole document.
 *
 * @param doc - The document.
 * @param next - The document with it.
 * @returns The new document, or the old one when it would break a rule.
 */
function ifValid(doc: PatternDocument, next: PatternDocument): PatternDocument {
  return patternDocumentSchema.safeParse(next).success ? next : doc;
}

/**
 * Removes a piece with its internal lines. Notches of other pieces that pair with it lose their partner, because a
 * document with a missing partner is refused.
 *
 * @param doc - The document.
 * @param pieceId - The piece.
 * @returns The document; the same one for an unknown piece.
 */
function removePiece(doc: PatternDocument, pieceId: string): PatternDocument {
  if (!doc.pieces.some((p) => p.id === pieceId)) return doc;
  const pieces = doc.pieces
    .filter((p) => p.id !== pieceId)
    .map((piece) => {
      if (!piece.notches.some((n) => n.pairsWith?.pieceId === pieceId)) return piece;
      const notches = piece.notches.map(({ pairsWith, ...notch }) =>
        pairsWith && pairsWith.pieceId !== pieceId ? { ...notch, pairsWith } : notch,
      );
      return { ...piece, notches };
    });
  return { ...doc, pieces, lines: doc.lines.filter((l) => l.pieceId !== pieceId) };
}

/**
 * Removes the item with an id.
 *
 * @param items - Items.
 * @param id - The one to remove.
 * @returns The rest, or undefined when it is not there.
 */
function without<T extends { readonly id: string }>(items: readonly T[], id: string): T[] | undefined {
  const rest = items.filter((item) => item.id !== id);
  return rest.length === items.length ? undefined : rest;
}

/** What each command does. A handler returns the same document when it changes nothing or is not possible. */
const HANDLERS: {
  readonly [K in CommandType]: (doc: PatternDocument, payload: CommandPayloads[K]) => PatternDocument;
} = {
  "add-piece": (doc, { piece }) =>
    hasLayerOfKind(doc, piece.layerId, "pieces")
      ? ifValid(doc, { ...doc, pieces: [...doc.pieces, piece] })
      : doc,
  "remove-piece": (doc, { pieceId }) => removePiece(doc, pieceId),
  "move-piece": (doc, { pieceId, to }) => changePiece(doc, pieceId, (piece) => movePiece(piece, to)),
  "rotate-piece": (doc, { pieceId, toDeg }) =>
    changePiece(doc, pieceId, (piece) => rotatePiece(piece, toDeg)),
  "set-piece-info": (doc, { pieceId, ...info }) =>
    changePiece(doc, pieceId, (piece) => setPieceInfo(piece, info)),
  "set-edge-allowance": (doc, { pieceId, edgeId, mm }) =>
    changePiece(doc, pieceId, (piece) => setEdgeAllowance(piece, edgeId, mm)),
  "move-node": (doc, payload) => {
    const { nodeId, to } = payload;
    if ("lineId" in payload) return changeLine(doc, payload.lineId, (line) => moveNode(line, nodeId, to));
    return changePiece(doc, payload.pieceId, (piece) =>
      withDartsMoved(piece, moveNode(piece, nodeId, to), nodeId),
    );
  },
  "move-handle": (doc, payload) =>
    changePath(doc, payload, (path) => moveHandle(path, payload.nodeId, payload.side, payload.to)),
  "insert-node": (doc, payload) =>
    changePath(doc, payload, (path, shape) => insertNode(path, payload, shape)),
  "remove-node": (doc, payload) => {
    const { nodeId } = payload;
    if ("lineId" in payload)
      return changeLine(doc, payload.lineId, (line) => removeNode(line, nodeId, "open"));
    return changePiece(doc, payload.pieceId, (piece) => {
      const isUsed = piece.edges.some((e) => e.fromNode === nodeId || e.toNode === nodeId);
      return isUsed ? piece : removeNode(piece, nodeId, "closed");
    });
  },
  "set-node-type": (doc, payload) =>
    changePath(doc, payload, (path) => setNodeType(path, payload.nodeId, payload.nodeType)),
  "add-line": (doc, { line }) =>
    hasLayerOfKind(doc, line.layerId, "construction")
      ? ifValid(doc, { ...doc, lines: [...doc.lines, line] })
      : doc,
  "remove-line": (doc, { lineId }) => {
    const lines = without(doc.lines, lineId);
    return lines ? { ...doc, lines } : doc;
  },
  "move-line": (doc, { lineId, by }) =>
    changeLine(doc, lineId, (line) =>
      by.x === 0 && by.y === 0 ? line : { ...line, nodes: line.nodes.map((node) => shiftedNode(node, by)) },
    ),
  "add-guide": (doc, { guide }) => {
    const isUsable = guide.id !== "" && !doc.guides.some((g) => g.id === guide.id);
    return isUsable && isWithinDocumentRange(guide.atMm) ? { ...doc, guides: [...doc.guides, guide] } : doc;
  },
  "move-guide": (doc, { guideId, atMm }) => {
    const index = doc.guides.findIndex((g) => g.id === guideId);
    const guide = doc.guides[index];
    if (!guide || guide.atMm === atMm || !isWithinDocumentRange(atMm)) return doc;
    return { ...doc, guides: doc.guides.with(index, { ...guide, atMm }) };
  },
  "remove-guide": (doc, { guideId }) => {
    const guides = without(doc.guides, guideId);
    return guides ? { ...doc, guides } : doc;
  },
  "add-layer": (doc, { layer }) => addLayer(doc, layer),
  "update-layer": (doc, { layerId, changes }) => updateLayer(doc, layerId, changes),
  "remove-layer": (doc, { layerId }) => removeLayer(doc, layerId),
  "set-layer": (doc, payload) => setLayer(doc, payload),
};

/** Commands that change what the design of an engine pattern describes, when they are about a piece. */
const CHANGES_DESIGN: ReadonlySet<CommandType> = new Set([
  "add-piece",
  "remove-piece",
  "set-piece-info",
  "move-node",
  "move-handle",
  "insert-node",
  "remove-node",
  "set-node-type",
]);

/**
 * The origin after a command: a change of a piece cuts the link of an engine document to its design (FR-EDIT-02). An
 * allowance does not, because it is a setting; nor do the place of a piece, layers, guides and open lines, because none
 * of them changes a piece (decision 552).
 *
 * @param origin - The origin before.
 * @param command - The command.
 * @returns The origin after.
 */
function originAfter(
  origin: PatternDocument["origin"],
  { type, payload }: EditorCommand,
): PatternDocument["origin"] {
  const isKept = !CHANGES_DESIGN.has(type) || "lineId" in payload;
  if (origin.kind !== "engine" || origin.detached || isKept) return origin;
  return { ...origin, detached: true };
}

/**
 * Applies a command to a document. Pure: the input is never changed, and unchanged pieces are shared. What lies on a
 * locked layer does not change.
 *
 * @param doc - A valid document.
 * @param command - The command.
 * @returns The new valid document, or the same object when the command changed nothing or was refused.
 */
export function applyCommand(doc: PatternDocument, command: EditorCommand): PatternDocument {
  if (isLocked(doc, command)) return doc;
  // The type of the payload follows from the type of the command, which TypeScript cannot follow through a table.
  const handler = HANDLERS[command.type] as (
    before: PatternDocument,
    payload: EditorCommand["payload"],
  ) => PatternDocument;
  const next = handler(doc, command.payload);
  return next === doc ? doc : { ...next, origin: originAfter(doc.origin, command) };
}
