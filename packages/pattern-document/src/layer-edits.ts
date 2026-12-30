/** Pure edits of the layers of a document. Each returns the same document when it changes nothing or is not possible. */
import type { DocumentLayer, PatternDocument } from "@tafsila/schemas";
import type { LayerChanges, PathTarget } from "./command-types";
import { hasLayerOfKind } from "./layers";

/** Something that lies on a layer. */
interface OnLayer {
  /** The layer. */
  readonly layerId: string;
}

/**
 * Adds a layer on top.
 *
 * @param doc - The document.
 * @param layer - The new layer.
 * @returns The document; the same one for a used or empty id, or an empty name.
 */
export function addLayer(doc: PatternDocument, layer: DocumentLayer): PatternDocument {
  const isUsable = layer.id !== "" && layer.name !== "" && !doc.layers.some((l) => l.id === layer.id);
  return isUsable ? { ...doc, layers: [...doc.layers, layer] } : doc;
}

/**
 * Renames, shows, hides, locks or unlocks a layer.
 *
 * @param doc - The document.
 * @param layerId - The layer.
 * @param changes - What changes.
 * @returns The document; the same one for an unknown layer, an empty name or no change.
 */
export function updateLayer(doc: PatternDocument, layerId: string, changes: LayerChanges): PatternDocument {
  const index = doc.layers.findIndex((l) => l.id === layerId);
  const layer = doc.layers[index];
  if (!layer) return doc;
  const { name = layer.name, visible = layer.visible, locked = layer.locked } = changes;
  const isSame = name === layer.name && visible === layer.visible && locked === layer.locked;
  if (name === "" || isSame) return doc;
  return { ...doc, layers: doc.layers.with(index, { ...layer, name, visible, locked }) };
}

/**
 * Removes a layer and puts what lies on it on the first unlocked layer of the same kind.
 *
 * @param doc - The document.
 * @param layerId - The layer.
 * @returns The document; the same one for an unknown layer or when no such other layer exists.
 */
export function removeLayer(doc: PatternDocument, layerId: string): PatternDocument {
  const kind = doc.layers.find((l) => l.id === layerId)?.kind;
  const layers = doc.layers.filter((l) => l.id !== layerId);
  const target = layers.find((l) => l.kind === kind && !l.locked);
  if (!target) return doc;
  /**
   * Moves the items of the removed layer.
   *
   * @param items - Pieces, lines or references.
   * @returns The items; one that lies elsewhere is the same object.
   */
  const moved = <T extends OnLayer>(items: readonly T[]): T[] =>
    items.map((item) => (item.layerId === layerId ? { ...item, layerId: target.id } : item));
  return {
    ...doc,
    layers,
    pieces: moved(doc.pieces),
    lines: moved(doc.lines),
    references: moved(doc.references),
  };
}

/**
 * Puts a piece on another layer of pieces, or a line on another construction layer.
 *
 * @param doc - The document.
 * @param target - The piece or line, and the layer.
 * @returns The document; the same one for an unknown target, a layer of another kind or no change.
 */
export function setLayer(doc: PatternDocument, target: PathTarget & OnLayer): PatternDocument {
  const { layerId } = target;
  /**
   * Puts the item with an id on the layer.
   *
   * @param items - Pieces or lines.
   * @param id - The wanted one.
   * @returns The new items, or undefined when there is nothing to change.
   */
  const changed = <T extends OnLayer & { readonly id: string }>(
    items: readonly T[],
    id: string,
  ): T[] | undefined => {
    const index = items.findIndex((item) => item.id === id);
    const item = items[index];
    return item && item.layerId !== layerId ? items.with(index, { ...item, layerId }) : undefined;
  };
  if ("lineId" in target) {
    const lines = hasLayerOfKind(doc, layerId, "construction") && changed(doc.lines, target.lineId);
    return lines ? { ...doc, lines } : doc;
  }
  const pieces = hasLayerOfKind(doc, layerId, "pieces") && changed(doc.pieces, target.pieceId);
  return pieces ? { ...doc, pieces } : doc;
}
