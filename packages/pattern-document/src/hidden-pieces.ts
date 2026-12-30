/** What of a document is not shown, for the note of the export and for a file without it (issue #552). */
import type { DocumentPiece, PatternDocument } from "@tafsila/schemas";
import { applyCommand } from "./commands";
import { isLayerHidden } from "./layers";

/**
 * The pieces that are not shown.
 *
 * @param doc - The document.
 * @param hidden - Pieces hidden on this visit.
 * @returns Those, and the pieces on hidden layers.
 */
export function hiddenPieces(doc: PatternDocument, hidden: ReadonlySet<string>): readonly DocumentPiece[] {
  return doc.pieces.filter((piece) => hidden.has(piece.id) || isLayerHidden(doc, piece.layerId));
}

/**
 * The document without some pieces, for a file. It is not an edit: the link to the design stays, and a lock does not
 * matter.
 *
 * @param doc - The document.
 * @param pieces - The pieces to leave out.
 * @returns A valid document without them and their internal lines.
 */
export function withoutPieces(doc: PatternDocument, pieces: readonly DocumentPiece[]): PatternDocument {
  const unlocked = { ...doc, layers: doc.layers.map((layer) => ({ ...layer, locked: false })) };
  const rest = pieces.reduce<PatternDocument>(
    (before, { id }) => applyCommand(before, { type: "remove-piece", payload: { pieceId: id } }),
    unlocked,
  );
  return { ...rest, layers: doc.layers, origin: doc.origin };
}
