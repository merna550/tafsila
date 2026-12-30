/** Pure edits of one piece that are not about its nodes. Each returns the same object when it changes nothing. */
import { bbox, samplePath } from "@tafsila/engine/drawing";
import type { DocumentPiece, Point } from "@tafsila/schemas";
import type { PieceInfo } from "./command-types";
import { nodesToPath } from "./outline";
import { pieceToCanvas } from "./placement";

/** Degrees in a full turn. */
const FULL_TURN_DEG = 360;

/**
 * Sets or clears the own allowance of one edge.
 *
 * @param piece - The piece.
 * @param edgeId - The edge.
 * @param mm - The allowance, or null to follow the document setting.
 * @returns The new piece; the same one for an unknown edge, a negative number or no change.
 */
export function setEdgeAllowance(piece: DocumentPiece, edgeId: string, mm: number | null): DocumentPiece {
  const index = piece.edges.findIndex((e) => e.id === edgeId);
  const edge = piece.edges[index];
  const next = mm ?? undefined;
  if (!edge || edge.seamAllowanceMm === next || (next !== undefined && next < 0)) return piece;
  const changed = { ...edge, seamAllowanceMm: next };
  if (next === undefined) delete changed.seamAllowanceMm;
  return { ...piece, edges: piece.edges.with(index, changed) };
}

/**
 * Moves a piece on the canvas.
 *
 * @param piece - The piece.
 * @param to - Its new place, in mm.
 * @returns The new piece; the same one for no change or a place that is not a number.
 */
export function movePiece(piece: DocumentPiece, to: Point): DocumentPiece {
  const { x, y } = piece.placement;
  if (!Number.isFinite(to.x) || !Number.isFinite(to.y) || (to.x === x && to.y === y)) return piece;
  return { ...piece, placement: { ...piece.placement, x: to.x, y: to.y } };
}

/**
 * The middle of the box of a piece, in its own coordinates: the point it turns around.
 *
 * @param piece - The piece.
 * @returns The middle.
 */
function ownMiddle(piece: DocumentPiece): Point {
  const { minX, minY, maxX, maxY } = bbox(samplePath(nodesToPath(piece.nodes)));
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
}

/**
 * The point on the canvas a piece turns around.
 *
 * @param piece - The piece.
 * @returns The middle of its box, in mm.
 */
export function pieceMiddle(piece: DocumentPiece): Point {
  return pieceToCanvas(piece.placement, ownMiddle(piece));
}

/**
 * Turns a piece on the canvas around the middle of its box, which stays where it is.
 *
 * @param piece - The piece.
 * @param toDeg - The new angle, clockwise; stored from 0 up to 360.
 * @returns The new piece; the same one for no change or an angle that is not a number.
 */
export function rotatePiece(piece: DocumentPiece, toDeg: number): DocumentPiece {
  const rotationDeg = ((toDeg % FULL_TURN_DEG) + FULL_TURN_DEG) % FULL_TURN_DEG;
  if (!Number.isFinite(rotationDeg) || rotationDeg === piece.placement.rotationDeg) return piece;
  const middle = ownMiddle(piece);
  const stays = pieceToCanvas(piece.placement, middle);
  const turned = pieceToCanvas({ x: 0, y: 0, rotationDeg }, middle);
  return { ...piece, placement: { x: stays.x - turned.x, y: stays.y - turned.y, rotationDeg } };
}

/**
 * Whether a name says something in both languages.
 *
 * @param name - The name.
 * @returns False when one of them is empty.
 */
function isPrintable({ ar, en }: DocumentPiece["name"]): boolean {
  return ar.trim() !== "" && en.trim() !== "";
}

/**
 * Whether a number can say how many pieces are cut.
 *
 * @param quantity - The number.
 * @returns True for a whole number from 1.
 */
function isCount(quantity: number): boolean {
  return Number.isSafeInteger(quantity) && quantity >= 1;
}

/**
 * Changes the name or the count of a piece. A stored name label gets the new text too, because the print prefers it over
 * the name of the piece.
 *
 * @param piece - The piece.
 * @param info - What changes.
 * @returns The new piece; the same one for no change, an empty name or a count that is not a whole number from 1.
 */
export function setPieceInfo(
  piece: DocumentPiece,
  { name = piece.name, quantity = piece.cut.quantity }: PieceInfo,
): DocumentPiece {
  const isSameName = name.ar === piece.name.ar && name.en === piece.name.en;
  if (!isPrintable(name) || !isCount(quantity) || (isSameName && quantity === piece.cut.quantity))
    return piece;
  const labels = isSameName
    ? piece.labels
    : piece.labels.map((label) => (label.kind === "name" ? { ...label, text: name } : label));
  return { ...piece, name, cut: { ...piece.cut, quantity }, labels };
}
