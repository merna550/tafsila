/** A pinhole camera over a table: mm on the table to pixels in a 4000 x 3000 photo. */
import type { Point } from "@tafsila/schemas";
import type { Matrix3 } from "../../src/homography";
export const PHOTO = { w: 4000, h: 3000 };
/** Focal length in pixels of a 26 mm-equivalent phone camera. */
const FOCAL = 2900;
/**
 * @param tiltDeg - Angle from straight down.
 * @param centre - Table point in the middle of the photo, mm.
 * @param heightMm - Distance from the lens to that point.
 * @param spinDeg - Turn of the phone.
 */
export function camera(tiltDeg: number, centre: Point, heightMm: number, spinDeg = 4): Matrix3 {
  const t = (tiltDeg * Math.PI) / 180,
    s = (spinDeg * Math.PI) / 180;
  const [ct, st, cs, ss] = [Math.cos(t), Math.sin(t), Math.cos(s), Math.sin(s)];
  // table (X, Y, 0) relative to the centre, spun, then tilted about the x axis
  const ax = [cs, -ss, -cs * centre.x + ss * centre.y];
  const ay = [ss, cs, -ss * centre.x - cs * centre.y];
  const z = [st * ay[0]!, st * ay[1]!, st * ay[2]! + heightMm];
  const row = (v: number[], k: number, c: number): number[] => v.map((q, i) => q * k * FOCAL + z[i]! * c);
  return [...row(ax, 1, PHOTO.w / 2), ...row(ay, ct, PHOTO.h / 2), ...z] as unknown as Matrix3;
}
/** Radial lens distortion around the photo centre; k1 is the share of shift at the corner. */
export function distort(p: Point, k1: number): Point {
  const [cx, cy] = [PHOTO.w / 2, PHOTO.h / 2];
  const r2 = ((p.x - cx) ** 2 + (p.y - cy) ** 2) / (cx * cx + cy * cy);
  return { x: cx + (p.x - cx) * (1 + k1 * r2), y: cy + (p.y - cy) * (1 + k1 * r2) };
}
