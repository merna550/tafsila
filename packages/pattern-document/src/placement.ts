/** Between the coordinates of a piece and those of the canvas: a piece is turned, then moved to its placement. */
import type { DocumentPiece, Point } from "@tafsila/schemas";

/** Where a piece lies on the canvas. */
export type PiecePlacement = DocumentPiece["placement"];

/** Degrees in half a turn. */
const HALF_TURN_DEG = 180;

/**
 * Turns a point around the origin.
 *
 * @param p - The point.
 * @param deg - The angle in degrees, clockwise on screen.
 * @returns The turned point; the same numbers for an angle of 0.
 */
function turned(p: Point, deg: number): Point {
  if (deg === 0) return p;
  const angle = (deg * Math.PI) / HALF_TURN_DEG;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return { x: p.x * cos - p.y * sin, y: p.x * sin + p.y * cos };
}

/**
 * A point of a piece on the canvas.
 *
 * @param placement - Where the piece lies.
 * @param p - The point in piece coordinates, mm.
 * @returns The point on the canvas, mm.
 */
export function pieceToCanvas(placement: PiecePlacement, p: Point): Point {
  const { x, y } = turned(p, placement.rotationDeg);
  return { x: x + placement.x, y: y + placement.y };
}

/**
 * A canvas point in the coordinates of a piece.
 *
 * @param placement - Where the piece lies.
 * @param p - The point on the canvas, mm.
 * @returns The point in piece coordinates, mm.
 */
export function canvasToPiece(placement: PiecePlacement, p: Point): Point {
  return turned({ x: p.x - placement.x, y: p.y - placement.y }, -placement.rotationDeg);
}
