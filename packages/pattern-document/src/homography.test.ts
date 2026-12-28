/** Calibration maths against a camera we know. */
import { describe, expect, it } from "vitest";
import { homographyFrom, measureMm, project, scaleFrom, type Matrix3 } from "./homography";

/** A camera about 25 degrees off the vertical: mm to pixels. */
const CAMERA: Matrix3 = [3.1, 0.35, 420, -0.22, 2.9, 310, 0.00021, 0.00034, 1];
const A4 = [
  { x: 0, y: 0 },
  { x: 210, y: 0 },
  { x: 210, y: 297 },
  { x: 0, y: 297 },
];

describe("homography", () => {
  it("recovers a known perspective within 0.01 mm", () => {
    const h = homographyFrom(A4.map((mm) => ({ mm, px: project(CAMERA, mm) })))!;
    for (const mm of [
      { x: 700, y: 900 },
      { x: -200, y: 50 },
      { x: 105, y: 148 },
    ]) {
      const back = project(h, project(CAMERA, mm));
      expect(Math.hypot(back.x - mm.x, back.y - mm.y)).toBeLessThan(0.01);
    }
    expect(
      measureMm(h, [project(CAMERA, { x: 0, y: 400 }), project(CAMERA, { x: 500, y: 400 })]),
    ).toBeCloseTo(500, 2);
  });
  it("refuses points on one line, too few points and a zero scale", () => {
    const line = [0, 1, 2, 3].map((k) => ({ px: { x: k, y: k }, mm: { x: k, y: k } }));
    expect(homographyFrom(line)).toBeNull();
    expect(homographyFrom(line.slice(1))).toBeNull();
    expect(scaleFrom({ x: 1, y: 1 }, { x: 1, y: 1 }, 100)).toBeNull();
  });
  it("scales from two points", () => {
    expect(
      measureMm(scaleFrom({ x: 0, y: 0 }, { x: 594, y: 0 }, 297)!, [
        { x: 0, y: 0 },
        { x: 200, y: 0 },
      ]),
    ).toBeCloseTo(100);
  });
});
