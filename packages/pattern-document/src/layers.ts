/** Lookups on the layers of a document: which are hidden, which are locked, and what a command touches (issue #552). */
import type { DocumentLayer, PatternDocument } from "@tafsila/schemas";
import type { EditorCommand } from "./command-types";

/** The layer internal and construction lines are drawn on in a new or upgraded document. */
export const CONSTRUCTION_LAYER: DocumentLayer = {
  id: "construction",
  name: "construction",
  visible: true,
  locked: false,
  kind: "construction",
};

/**
 * An id nobody uses: the base itself, or with the first free number from 2 on.
 *
 * @param base - The wanted id.
 * @param used - Ids in use.
 * @returns The id.
 */
export function freeId(base: string, used: ReadonlySet<unknown>): string {
  if (!used.has(base)) return base;
  let number = 2;
  while (used.has(`${base}-${number}`)) number += 1;
  return `${base}-${number}`;
}

/**
 * Whether a layer is hidden.
 *
 * @param doc - The document.
 * @param layerId - The layer.
 * @returns True for a hidden layer.
 */
export function isLayerHidden(doc: PatternDocument, layerId: string): boolean {
  return doc.layers.some((layer) => layer.id === layerId && !layer.visible);
}

/**
 * Whether something can be put on a layer: pieces lie on layers of pieces, open lines on construction layers.
 *
 * @param doc - The document.
 * @param layerId - The layer.
 * @param kind - The kind of layer needed.
 * @returns True when the layer exists and has that kind.
 */
export function hasLayerOfKind(doc: PatternDocument, layerId: string, kind: DocumentLayer["kind"]): boolean {
  return doc.layers.some((layer) => layer.id === layerId && layer.kind === kind);
}

/**
 * The layers of the pieces and lines a command changes, and the layers it changes itself.
 *
 * @param doc - The document.
 * @param command - The command.
 * @returns Ids of layers; undefined stands for something that does not exist.
 */
function touchedLayers(doc: PatternDocument, { type, payload }: EditorCommand): (string | undefined)[] {
  const touched: (string | undefined)[] = [];
  if ("layerId" in payload) touched.push(payload.layerId);
  if ("piece" in payload) touched.push(payload.piece.layerId);
  if ("line" in payload) touched.push(payload.line.layerId);
  if ("pieceId" in payload) touched.push(doc.pieces.find((p) => p.id === payload.pieceId)?.layerId);
  if ("lineId" in payload) touched.push(doc.lines.find((l) => l.id === payload.lineId)?.layerId);
  if (type === "remove-piece")
    touched.push(...doc.lines.filter((l) => l.pieceId === payload.pieceId).map((l) => l.layerId));
  return touched;
}

/**
 * Whether a command changes something on a locked layer. Only `update-layer` may, because it is how a layer is unlocked.
 *
 * @param doc - The document.
 * @param command - The command.
 * @returns True when the command must be refused; the page then says why.
 */
export function isLocked(doc: PatternDocument, command: EditorCommand): boolean {
  if (command.type === "update-layer") return false;
  const locked = new Set<string | undefined>(doc.layers.filter((l) => l.locked).map((l) => l.id));
  return locked.size > 0 && touchedLayers(doc, command).some((id) => locked.has(id));
}
