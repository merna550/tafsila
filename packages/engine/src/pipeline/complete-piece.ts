/** Turns a piece in progress into a complete one; shared by the generated and the hand-drawn pattern. */
import type { Piece } from "@tafsila/schemas";
import { bbox, samplePath } from "../geometry";
import type { PieceDraft } from "./draft-context";

/**
 * Fills the parts the finishing step has not provided yet (cut path = stitch path, no labels, bounding box).
 *
 * @param piece - A piece in progress.
 * @returns A complete piece.
 */
export function completePiece(piece: PieceDraft): Piece {
  const cutPath = piece.cutPath ?? piece.stitchPath;
  const box = bbox(samplePath(cutPath));
  return {
    ...piece,
    cutPath,
    labels: piece.labels ?? [],
    bbox: piece.bbox ?? { widthMm: box.maxX - box.minX, heightMm: box.maxY - box.minY },
  };
}
