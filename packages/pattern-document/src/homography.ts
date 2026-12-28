/** Photo calibration: a 3x3 homography from four known points, or a plain scale from two. No library (spike #541). */
import type { Point } from "@tafsila/schemas";

/** A 3x3 matrix, row by row. */
export type Matrix3 = readonly [number, number, number, number, number, number, number, number, number];

/** One clicked pixel and where it lies in real millimetres. */
export interface CalibrationPoint {
  /** Pixel in the photo. */
  readonly px: Point;
  /** Real position in mm. */
  readonly mm: Point;
}

/** Smallest usable pivot; below it the points are on one line. */
const PIVOT_EPSILON = 1e-10;
/** Unknowns of a homography with the last entry fixed to 1. */
const UNKNOWNS = 8;

/**
 * Solves a square linear system by Gaussian elimination with partial pivoting.
 *
 * @param rows - Coefficient rows, each with its right-hand side at the end.
 * @returns The solution, or null when the system is singular.
 */
function solve(rows: number[][]): number[] | null {
  const n = rows.length;
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < n; r += 1)
      if (Math.abs(rows[r]![col]!) > Math.abs(rows[pivot]![col]!)) pivot = r;
    [rows[col], rows[pivot]] = [rows[pivot]!, rows[col]!];
    const head = rows[col]!;
    if (Math.abs(head[col]!) < PIVOT_EPSILON) return null;
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const k = rows[r]![col]! / head[col]!;
      for (let c = col; c <= n; c += 1) rows[r]![c]! -= k * head[c]!;
    }
  }
  return rows.map((row, i) => row[n]! / row[i]!);
}

/**
 * Centres points and scales them to about 1, which keeps the system well conditioned (Hartley normalisation).
 *
 * @param points - The points.
 * @returns The scale and shift to apply: `(p - centre) * scale`.
 */
function normaliser(points: readonly Point[]): { cx: number; cy: number; k: number } {
  const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length;
  const mean = points.reduce((s, p) => s + Math.hypot(p.x - cx, p.y - cy), 0) / points.length;
  return { cx, cy, k: mean > 0 ? Math.SQRT2 / mean : 1 };
}

/**
 * Multiplies two 3x3 matrices.
 *
 * @param a - Left.
 * @param b - Right.
 * @returns The product.
 */
export function multiply(a: Matrix3, b: Matrix3): Matrix3 {
  const cell = (r: number, c: number): number =>
    a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[c + 3]! + a[r * 3 + 2]! * b[c + 6]!;
  return [
    cell(0, 0),
    cell(0, 1),
    cell(0, 2),
    cell(1, 0),
    cell(1, 1),
    cell(1, 2),
    cell(2, 0),
    cell(2, 1),
    cell(2, 2),
  ];
}

/**
 * The homography that maps photo pixels to mm. Four points give the exact one; more give the least-squares fit.
 *
 * @param points - Four or more pairs, no three on one line.
 * @returns The matrix, or null when the points cannot define one.
 */
export function homographyFrom(points: readonly CalibrationPoint[]): Matrix3 | null {
  const needed = 4;
  if (points.length < needed) return null;
  const a = normaliser(points.map((p) => p.px));
  const b = normaliser(points.map((p) => p.mm));
  const normal = Array.from({ length: UNKNOWNS }, () => new Array<number>(UNKNOWNS + 1).fill(0));
  for (const { px, mm } of points) {
    const x = (px.x - a.cx) * a.k;
    const y = (px.y - a.cy) * a.k;
    const u = (mm.x - b.cx) * b.k;
    const v = (mm.y - b.cy) * b.k;
    for (const row of [
      [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
      [0, 0, 0, x, y, 1, -v * x, -v * y, v],
    ])
      for (let i = 0; i < UNKNOWNS; i += 1)
        for (let j = 0; j <= UNKNOWNS; j += 1) normal[i]![j]! += row[i]! * row[j]!;
  }
  const h = solve(normal);
  if (!h || !h.every(Number.isFinite)) return null;
  const toUnit: Matrix3 = [a.k, 0, -a.cx * a.k, 0, a.k, -a.cy * a.k, 0, 0, 1];
  const fromUnit: Matrix3 = [1 / b.k, 0, b.cx, 0, 1 / b.k, b.cy, 0, 0, 1];
  return multiply(fromUnit, multiply([...h, 1] as unknown as Matrix3, toUnit));
}

/**
 * Scale-only calibration from two points a known distance apart (a flat scan, or a photo taken straight from above).
 *
 * @param a - First pixel.
 * @param b - Second pixel.
 * @param distanceMm - Real distance.
 * @returns The matrix, or null when the pixels coincide or the distance is not positive.
 */
export function scaleFrom(a: Point, b: Point, distanceMm: number): Matrix3 | null {
  const px = Math.hypot(b.x - a.x, b.y - a.y);
  if (px === 0 || !(distanceMm > 0)) return null;
  const k = distanceMm / px;
  return [k, 0, 0, 0, k, 0, 0, 0, 1];
}

/**
 * Maps a point through a homography.
 *
 * @param m - The matrix.
 * @param p - The point.
 * @returns The mapped point.
 */
export function project(m: Matrix3, p: Point): Point {
  const w = m[6] * p.x + m[7] * p.y + m[8];
  return { x: (m[0] * p.x + m[1] * p.y + m[2]) / w, y: (m[3] * p.x + m[4] * p.y + m[5]) / w };
}

/**
 * Length of a line of clicks in mm.
 *
 * @param m - Pixels to mm.
 * @param pixels - Clicked pixels in order.
 * @returns The length in mm.
 */
export function measureMm(m: Matrix3, pixels: readonly Point[]): number {
  const mm = pixels.map((p) => project(m, p));
  return mm.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - mm[i]!.x, p.y - mm[i]!.y), 0);
}

/**
 * CSS `matrix3d` that shows the photo corrected, with 1 CSS pixel per mm before zoom.
 *
 * @param m - Pixels to mm.
 * @returns The transform value (use with `transform-origin: 0 0`).
 */
export function toCssMatrix(m: Matrix3): string {
  const [a, b, c, d, e, f, g, h, i] = m;
  return `matrix3d(${[a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, i].join(",")})`;
}
