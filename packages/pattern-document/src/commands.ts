/**
 * Editing commands and history. A command is plain data applied by a pure reducer; a history entry keeps the command
 * and the document on both sides. Unchanged parts are shared, so undo is a pointer swap.
 */
import type { DocumentNode, DocumentPiece, PatternDocument, Point } from "@tafsila/schemas";
import { nodeIndex } from "./outline";

/** Every edit the prototype knows. Payloads are plain JSON, so a log of them can be stored or replayed. */
export type EditorCommand =
  | { type: "move-node"; payload: { pieceId: string; nodeId: string; to: Point } }
  | {
      type: "move-handle";
      payload: { pieceId: string; nodeId: string; side: "in" | "out"; to: Point };
    }
  | { type: "insert-node"; payload: { pieceId: string; afterNodeId: string; t: number; newId: string } }
  | { type: "remove-node"; payload: { pieceId: string; nodeId: string } }
  | { type: "set-node-type"; payload: { pieceId: string; nodeId: string; nodeType: DocumentNode["type"] } }
  | { type: "set-edge-allowance"; payload: { pieceId: string; edgeId: string; mm: number | null } };

/**
 * Point between two others.
 *
 * @param a - Start.
 * @param b - End.
 * @param t - Share of the way.
 * @returns The point.
 */
function mix(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * Moves a node with its handles.
 *
 * @param node - The node.
 * @param to - New position.
 * @returns The moved node.
 */
export function moveNode(node: DocumentNode, to: Point): DocumentNode {
  const dx = to.x - node.at.x;
  const dy = to.y - node.at.y;
  const shift = (p: Point): Point => ({ x: p.x + dx, y: p.y + dy });
  return {
    ...node,
    at: to,
    ...(node.in ? { in: shift(node.in) } : {}),
    ...(node.out ? { out: shift(node.out) } : {}),
  };
}

/**
 * Moves one handle. The other one turns with it on a smooth node and mirrors it on a symmetric one.
 *
 * @param node - The node.
 * @param side - Which handle.
 * @param to - New position.
 * @returns The changed node.
 */
export function moveHandle(node: DocumentNode, side: "in" | "out", to: Point): DocumentNode {
  const other = side === "in" ? "out" : "in";
  const opposite = node[other];
  const moved = { ...node, [side]: to };
  const reach = Math.hypot(node.at.x - to.x, node.at.y - to.y);
  if (node.type === "corner" || !opposite || reach === 0) return moved;
  const length =
    node.type === "symmetric" ? reach : Math.hypot(opposite.x - node.at.x, opposite.y - node.at.y);
  const k = length / reach;
  return {
    ...moved,
    [other]: { x: node.at.x + (node.at.x - to.x) * k, y: node.at.y + (node.at.y - to.y) * k },
  };
}

/**
 * Inserts a node on the segment after a node without changing the drawn shape (de Casteljau on a curve).
 *
 * @param piece - The piece.
 * @param p - Command payload.
 * @returns The piece with one more node; every edge, notch and allowance keeps its ids.
 */
function insertNode(
  piece: DocumentPiece,
  p: { afterNodeId: string; t: number; newId: string },
): DocumentPiece {
  const i = nodeIndex(piece, p.afterNodeId);
  if (i < 0 || p.t <= 0 || p.t >= 1 || nodeIndex(piece, p.newId) >= 0) return piece;
  const j = (i + 1) % piece.nodes.length;
  const a = piece.nodes[i]!;
  const b = piece.nodes[j]!;
  const nodes = [...piece.nodes];
  if (!a.out && !b.in) {
    nodes.splice(i + 1, 0, { id: p.newId, at: mix(a.at, b.at, p.t), type: "corner" });
    return { ...piece, nodes };
  }
  const c1 = a.out ?? a.at;
  const c2 = b.in ?? b.at;
  const ab = mix(a.at, c1, p.t);
  const bc = mix(c1, c2, p.t);
  const cd = mix(c2, b.at, p.t);
  const abc = mix(ab, bc, p.t);
  const bcd = mix(bc, cd, p.t);
  nodes[i] = { ...a, out: ab };
  nodes[j] = { ...nodes[j]!, in: cd };
  nodes.splice(i + 1, 0, { id: p.newId, at: mix(abc, bcd, p.t), in: abc, out: bcd, type: "smooth" });
  return { ...piece, nodes };
}

/**
 * Removes a node that no edge starts or ends at; a node an edge needs stays.
 *
 * @param piece - The piece.
 * @param nodeId - The node.
 * @returns The piece, unchanged when the node cannot go.
 */
function removeNode(piece: DocumentPiece, nodeId: string): DocumentPiece {
  const used = piece.edges.some((e) => e.fromNode === nodeId || e.toNode === nodeId);
  const minimum = 3;
  if (used || piece.nodes.length <= minimum) return piece;
  return { ...piece, nodes: piece.nodes.filter((n) => n.id !== nodeId) };
}

/**
 * Applies a command to one piece.
 *
 * @param piece - The piece the command names.
 * @param command - The command.
 * @returns The new piece, or the same object when nothing changed.
 */
function applyToPiece(piece: DocumentPiece, command: EditorCommand): DocumentPiece {
  const patchNode = (nodeId: string, change: (n: DocumentNode) => DocumentNode): DocumentPiece =>
    nodeIndex(piece, nodeId) < 0
      ? piece
      : { ...piece, nodes: piece.nodes.map((n) => (n.id === nodeId ? change(n) : n)) };
  switch (command.type) {
    case "move-node":
      return patchNode(command.payload.nodeId, (n) => moveNode(n, command.payload.to));
    case "move-handle":
      return patchNode(command.payload.nodeId, (n) =>
        moveHandle(n, command.payload.side, command.payload.to),
      );
    case "set-node-type":
      return patchNode(command.payload.nodeId, (n) => ({ ...n, type: command.payload.nodeType }));
    case "insert-node":
      return insertNode(piece, command.payload);
    case "remove-node":
      return removeNode(piece, command.payload.nodeId);
    case "set-edge-allowance": {
      const { edgeId, mm } = command.payload;
      if (!piece.edges.some((e) => e.id === edgeId)) return piece;
      const edges = piece.edges.map((e) => {
        if (e.id !== edgeId) return e;
        const { seamAllowanceMm: _old, ...rest } = e;
        return mm === null ? rest : { ...rest, seamAllowanceMm: mm };
      });
      return { ...piece, edges };
    }
  }
}

/**
 * Applies a command to a document. Pure: the input is never changed. A geometry edit detaches an engine document.
 *
 * @param doc - The document.
 * @param command - The command.
 * @returns The new document, or the same object when the command changed nothing.
 */
export function applyCommand(doc: PatternDocument, command: EditorCommand): PatternDocument {
  const index = doc.pieces.findIndex((p) => p.id === command.payload.pieceId);
  const before = doc.pieces[index];
  if (!before) return doc;
  const after = applyToPiece(before, command);
  if (after === before) return doc;
  const detaches = doc.origin.kind === "engine" && command.type !== "set-edge-allowance";
  return {
    ...doc,
    origin: detaches && doc.origin.kind === "engine" ? { ...doc.origin, detached: true } : doc.origin,
    pieces: doc.pieces.map((p, i) => (i === index ? after : p)),
  };
}

/** One step of the history. */
export interface HistoryEntry {
  /** What was done. */
  readonly command: EditorCommand;
  /** The document before it. */
  readonly before: PatternDocument;
  /** The document after it. */
  readonly after: PatternDocument;
}

/** A document with its undo and redo stacks. */
export interface EditorHistory {
  /** The document on screen. */
  readonly present: PatternDocument;
  /** Steps to undo, oldest first. */
  readonly past: readonly HistoryEntry[];
  /** Steps to redo, nearest first. */
  readonly future: readonly HistoryEntry[];
}

/** Undo steps kept; older ones are dropped. */
export const HISTORY_LIMIT = 200;

/**
 * Starts a history.
 *
 * @param doc - The first document.
 * @returns A history with nothing to undo.
 */
export function createHistory(doc: PatternDocument): EditorHistory {
  return { present: doc, past: [], future: [] };
}

/**
 * Runs a command and records it. A drag records once, on release.
 *
 * @param history - Current history.
 * @param command - The command.
 * @returns The new history; the same object when the command changed nothing.
 */
export function execute(history: EditorHistory, command: EditorCommand): EditorHistory {
  const after = applyCommand(history.present, command);
  if (after === history.present) return history;
  const entry = { command, before: history.present, after };
  return { present: after, past: [...history.past, entry].slice(-HISTORY_LIMIT), future: [] };
}

/**
 * Goes back one step.
 *
 * @param history - Current history.
 * @returns The new history.
 */
export function undo(history: EditorHistory): EditorHistory {
  const entry = history.past.at(-1);
  if (!entry) return history;
  return { present: entry.before, past: history.past.slice(0, -1), future: [entry, ...history.future] };
}

/**
 * Goes forward one step.
 *
 * @param history - Current history.
 * @returns The new history.
 */
export function redo(history: EditorHistory): EditorHistory {
  const [entry, ...rest] = history.future;
  if (!entry) return history;
  return { present: entry.after, past: [...history.past, entry], future: rest };
}
