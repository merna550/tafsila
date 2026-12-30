/** Snapping of a whole piece to the guides of the canvas while it is moved (FR-EDIT-06). */
import type { DocumentGuide, DocumentPiece, Point } from "@tafsila/schemas";
import { pieceToCanvas } from "./placement";
import type { Snap } from "./snap";

/** A node of the piece that is close to a guide. */
interface NearGuide {
  /** The guide. */
  readonly guide: DocumentGuide;
  /** The node on the canvas. */
  readonly at: Point;
  /** How far the piece must move along the axis, in mm. */
  readonly byMm: number;
}

/** How far a piece moves to lie on guides, and the sign for it. */
export interface PieceSnap {
  /** The move in mm. */
  readonly by: Point;
  /** The node that lands on a guide. */
  readonly snap: Snap;
}

/**
 * Finds the nearest upright and the nearest level guide next to a node of a piece. Both can hold at once, as in a corner.
 *
 * @param guides - The guides.
 * @param piece - The piece where the pointer put it.
 * @param radiusMm - How close counts.
 * @returns The move that puts the piece on them, or null when none is near.
 */
export function snapPieceToGuides(
  guides: readonly DocumentGuide[],
  piece: DocumentPiece,
  radiusMm: number,
): PieceSnap | null {
  const nodes = piece.nodes.map((node) => pieceToCanvas(piece.placement, node.at));
  /**
   * The nearest pair of a node and a guide along one axis.
   *
   * @param axis - `x` for upright guides.
   * @returns The pair, or undefined.
   */
  const nearestOn = (axis: "x" | "y"): NearGuide | undefined =>
    guides
      .filter((guide) => guide.axis === axis)
      .flatMap((guide) => nodes.map((at): NearGuide => ({ guide, at, byMm: guide.atMm - at[axis] })))
      .filter(({ byMm }) => Math.abs(byMm) <= radiusMm)
      .toSorted((a, b) => Math.abs(a.byMm) - Math.abs(b.byMm))[0];
  const [upright, level] = [nearestOn("x"), nearestOn("y")];
  const found = upright ?? level;
  if (!found) return null;
  const by = { x: upright?.byMm ?? 0, y: level?.byMm ?? 0 };
  const at = { x: found.at.x + by.x, y: found.at.y + by.y };
  return { by, snap: { kind: "align", at, guides: [], guideId: found.guide.id } };
}
