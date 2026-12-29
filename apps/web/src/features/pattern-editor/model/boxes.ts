/** Boxes on the canvas, for "fit all" and "fit the piece". */
import { pieceToCanvas } from "@tafsila/pattern-document";
import type { LoneScenePiece } from "@tafsila/engine/viewer";
import type { DocumentPiece } from "@tafsila/schemas";
import type { MmBox } from "@/shared/viewport";

/** What is framed when there is nothing to frame: one sheet of paper. */
const EMPTY_BOX: MmBox = { x: 0, y: 0, widthMm: 210, heightMm: 297 };

/**
 * The box around some pieces.
 *
 * @param pieces - The pieces.
 * @param drawings - Their finished drawings by id.
 * @returns The box around their cut lines on the canvas.
 */
export function boxOf(
  pieces: readonly DocumentPiece[],
  drawings: Readonly<Record<string, LoneScenePiece>>,
): MmBox {
  const corners = pieces.flatMap((piece) => {
    const drawing = drawings[piece.id];
    if (!drawing) return [];
    const { x, y } = drawing.cell;
    const { widthMm, heightMm } = drawing.bboxMm;
    return [
      { x, y },
      { x: x + widthMm, y },
      { x, y: y + heightMm },
      { x: x + widthMm, y: y + heightMm },
    ].map((corner) => pieceToCanvas(piece.placement, corner));
  });
  if (corners.length === 0) return EMPTY_BOX;
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, widthMm: Math.max(...xs) - x, heightMm: Math.max(...ys) - y };
}
