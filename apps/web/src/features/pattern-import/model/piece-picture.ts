/** The small pictures of imported pieces: drawn by us from numbers, never from the file (decision 551). */
import { pathData } from "@tafsila/engine/viewer";
import type { Path, Point } from "@tafsila/schemas";

/** Empty space around a picture, as a share of its size. */
const MARGIN_SHARE = 0.06;

/** Pieces in one picture. */
export interface PiecePicture {
  /** The part of the drawing that is shown, mm. */
  readonly viewBox: string;
  /** One line per piece. */
  readonly lines: readonly { readonly id: string; readonly d: string }[];
}

/**
 * The points that hold a line: its ends and handles. The line never leaves the box around them.
 *
 * @param path - The line.
 * @returns The points.
 */
function pointsOf(path: Path): Point[] {
  return path.flatMap((segment) =>
    segment.kind === "cubic"
      ? [segment.from, segment.c1, segment.c2, segment.to]
      : [segment.from, segment.to],
  );
}

/**
 * Draws closed lines into one picture.
 *
 * @param pieces - The lines with their ids, mm.
 * @returns The picture.
 */
export function pictureOf(pieces: readonly { readonly id: string; readonly outline: Path }[]): PiecePicture {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, y } of pieces.flatMap((piece) => pointsOf(piece.outline))) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const margin = Math.max(maxX - minX, maxY - minY) * MARGIN_SHARE;
  const box = [minX - margin, minY - margin, maxX - minX + 2 * margin, maxY - minY + 2 * margin];
  return {
    viewBox: box.join(" "),
    lines: pieces.map(({ id, outline }) => ({ id, d: pathData(outline, true) })),
  };
}
