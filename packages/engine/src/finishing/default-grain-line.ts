/**
 * The grain line a piece gets when nobody drew one. A leaf file apart from `grain.ts`, which loads the pipeline: the
 * pattern editor page uses it for a drawn piece (`@tafsila/engine/drawing`, issue #552).
 */
import type { Piece, Point } from "@tafsila/schemas";
import { GRAIN_LINE_LENGTH_RATIO, GRAIN_LINE_MIN_MM } from "../constants/labels";
import { samplePath } from "../geometry/path";
import { bbox } from "../geometry/polygon";

/** Direction of a default grain line in the piece frame. */
export type GrainDirection = "vertical" | "horizontal";

/**
 * A grain line centred in the piece box, parallel to the centre line (vertical in the block frame).
 *
 * @param stitchPath - The closed stitch path of the piece.
 * @param direction - `vertical` (default) or `horizontal`.
 * @returns Two points, start then end.
 * @example
 * defaultGrainLine(rectanglePath) // [{ x: 100, y: 60 }, { x: 100, y: 240 }] for a 200 x 300 piece
 */
export function defaultGrainLine(
  stitchPath: Piece["stitchPath"],
  direction: GrainDirection = "vertical",
): [Point, Point] {
  const box = bbox(samplePath(stitchPath));
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  const extent = direction === "vertical" ? box.maxY - box.minY : box.maxX - box.minX;
  const half = Math.max(extent * GRAIN_LINE_LENGTH_RATIO, GRAIN_LINE_MIN_MM) / 2;
  return direction === "vertical"
    ? [
        { x: cx, y: cy - half },
        { x: cx, y: cy + half },
      ]
    : [
        { x: cx - half, y: cy },
        { x: cx + half, y: cy },
      ];
}
