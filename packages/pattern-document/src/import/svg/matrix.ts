/** Affine maps of the `transform` attribute, read strictly: `svgpath` skips a broken transform, which would move a piece (issue #551). */
import type { Point } from "@tafsila/schemas";
import { numberList } from "./numbers";

/** `x' = a x + c y + e` and `y' = b x + d y + f`. */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

/** Moves nothing. */
export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** Degrees in half a turn. */
const HALF_TURN_DEG = 180;

/**
 * The map that applies `inner` first and `outer` after it.
 *
 * @param outer - Of the element around.
 * @param inner - Of the element inside.
 * @returns Both.
 */
export function multiply(outer: Matrix, inner: Matrix): Matrix {
  const [a, b, c, d, e, f] = outer;
  const [p, q, r, s, t, u] = inner;
  return [a * p + c * q, b * p + d * q, a * r + c * s, b * r + d * s, a * t + c * u + e, b * t + d * u + f];
}

/**
 * Moves a point.
 *
 * @param matrix - The map.
 * @param point - The point.
 * @param point.x - Across.
 * @param point.y - Down.
 * @returns The moved point.
 */
export function mapPoint([a, b, c, d, e, f]: Matrix, { x, y }: Point): Point {
  return { x: a * x + c * y + e, y: b * x + d * y + f };
}

/**
 * Whether every number of a map can be calculated with.
 *
 * @param matrix - The map.
 * @returns False when one is infinite or no number.
 */
export function isFiniteMatrix(matrix: Matrix): boolean {
  return matrix.every(Number.isFinite);
}

/**
 * Degrees as radians.
 *
 * @param degrees - The angle.
 * @returns The angle in radians.
 */
export function radians(degrees: number): number {
  return (degrees * Math.PI) / HALF_TURN_DEG;
}

/** Builds the map of one function, or null when the count of numbers is wrong. */
type Transform = (numbers: readonly number[]) => Matrix | null;

/**
 * The map of `matrix(a b c d e f)`.
 *
 * @param numbers - Its numbers.
 * @returns The map, or null for another count.
 */
function plain(numbers: readonly number[]): Matrix | null {
  return numbers.length === IDENTITY.length ? (numbers as unknown as Matrix) : null;
}

/**
 * The map of `translate(x)` or `translate(x y)`.
 *
 * @param numbers - Its numbers.
 * @returns The map, or null for another count.
 */
function translation([x, y = 0, ...more]: readonly number[]): Matrix | null {
  return x === undefined || more.length > 0 ? null : [1, 0, 0, 1, x, y];
}

/**
 * The map of `scale(x)` or `scale(x y)`.
 *
 * @param numbers - Its numbers.
 * @returns The map, or null for another count.
 */
function scaling([x, y, ...more]: readonly number[]): Matrix | null {
  return x === undefined || more.length > 0 ? null : [x, 0, 0, y ?? x, 0, 0];
}

/**
 * The slope of `skewX(angle)` and `skewY(angle)`.
 *
 * @param numbers - Its numbers.
 * @returns The tangent of the angle; not finite for another count, so the shape is not read.
 */
function slope([angle, ...more]: readonly number[]): number {
  return angle === undefined || more.length > 0 ? NaN : Math.tan(radians(angle));
}

/**
 * The map of `skewX(angle)`.
 *
 * @param numbers - Its numbers.
 * @returns The map.
 */
function skewAcross(numbers: readonly number[]): Matrix {
  return [1, 0, slope(numbers), 1, 0, 0];
}

/**
 * The map of `skewY(angle)`.
 *
 * @param numbers - Its numbers.
 * @returns The map.
 */
function skewDown(numbers: readonly number[]): Matrix {
  return [1, slope(numbers), 0, 1, 0, 0];
}

/** The transform functions of SVG. */
const TRANSFORMS: ReadonlyMap<string, Transform> = new Map<string, Transform>([
  ["matrix", plain],
  ["translate", translation],
  ["scale", scaling],
  ["rotate", rotation],
  ["skewX", skewAcross],
  ["skewY", skewDown],
]);

/**
 * The map of `rotate(angle)` or `rotate(angle x y)`.
 *
 * @param numbers - Its numbers.
 * @returns The map, or null for another count.
 */
function rotation(numbers: readonly number[]): Matrix | null {
  const [angle, x, y] = numbers;
  if (angle === undefined || numbers.length === 2 || numbers.length > "axy".length) return null;
  const cos = Math.cos(radians(angle));
  const sin = Math.sin(radians(angle));
  const turn: Matrix = [cos, sin, -sin, cos, 0, 0];
  if (x === undefined || y === undefined) return turn;
  return multiply([1, 0, 0, 1, x, y], multiply(turn, [1, 0, 0, 1, -x, -y]));
}

/**
 * Reads one function without its closing bracket.
 *
 * @param text - For example `, rotate(90`.
 * @returns The map, or null when it is not exactly one known function.
 */
function parseOne(text: string): Matrix | null {
  const [head = "", numbers, ...rest] = text.split("(");
  if (numbers === undefined || rest.length > 0) return null;
  const name = head.replace(/^[\s,]+/, "").trimEnd();
  const list = numberList(numbers);
  return list === null ? null : (TRANSFORMS.get(name)?.(list) ?? null);
}

/**
 * Reads a `transform` attribute.
 *
 * @param text - The attribute; absent means no transform.
 * @returns The map, or null when any part is not understood or not finite.
 */
export function parseTransform(text: string | undefined): Matrix | null {
  if (text === undefined || text.trim() === "" || text.trim() === "none") return IDENTITY;
  const parts = text.split(")");
  if (parts.pop()!.trim() !== "") return null;
  let matrix = IDENTITY;
  for (const part of parts) {
    const one = parseOne(part);
    if (!one) return null;
    matrix = multiply(matrix, one);
  }
  return isFiniteMatrix(matrix) ? matrix : null;
}
