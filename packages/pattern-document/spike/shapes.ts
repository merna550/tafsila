/** The 12 outlines every seam-allowance candidate is measured on. Allowances in mm, one per segment. */
import type { Path, Point } from "@tafsila/schemas";

/** One test outline. */
export interface Shape {
  readonly name: string;
  readonly path: Path;
  readonly mm: readonly number[];
}
const p = (x: number, y: number): Point => ({ x, y });
/** Builds a closed path from corner points and curves: each entry is `[to]` or `[c1, c2, to]`. */
function outline(start: Point, steps: (readonly Point[])[]): Path {
  let at = start;
  return steps.map((s) => {
    const from = at;
    at = s.at(-1)!;
    return s.length === 1
      ? { kind: "line" as const, from, to: at }
      : { kind: "cubic" as const, from, c1: s[0]!, c2: s[1]!, to: at };
  });
}
const even = (path: Path, mm: number): number[] => path.map(() => mm);
const S = outline(p(0, 0), [
  [p(200, 0)],
  [p(200, 80), p(260, 120), p(200, 200)],
  [p(0, 200)],
  [p(60, 130), p(-60, 70), p(0, 0)],
]);
const handles = outline(p(0, 0), [[p(0, 0), p(200, 0), p(200, 0)], [p(200, 200)], [p(0, 200)], [p(0, 0)]]);
const U = outline(p(0, 0), [
  [p(200, 0)],
  [p(200, 200)],
  [p(106, 200)],
  [p(106, 92), p(94, 92), p(94, 200)],
  [p(0, 200)],
  [p(0, 0)],
]);
const slot = outline(p(0, 0), [
  [p(200, 0)],
  [p(200, 200)],
  [p(105, 200)],
  [p(105, 140)],
  [p(95, 140)],
  [p(95, 200)],
  [p(0, 200)],
  [p(0, 0)],
]);
const star = (() => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? 120 : 50;
    const a = (i * Math.PI) / 5;
    return p(200 + r * Math.cos(a), 200 + r * Math.sin(a));
  });
  return outline(
    pts[0]!,
    [...pts.slice(1), pts[0]!].map((q) => [q]),
  );
})();
const dart = outline(p(0, 0), [
  [p(200, 0)],
  [p(200, 300)],
  [p(120, 300)],
  [p(100, 180)],
  [p(80, 300)],
  [p(0, 300)],
  [p(0, 0)],
]);
const cap = outline(p(0, 0), [
  [p(320, 0)],
  [p(250, 20), p(230, 140), p(160, 140)],
  [p(90, 140), p(70, 20), p(0, 0)],
]);
const neck = outline(p(0, 0), [
  [p(240, 0)],
  [p(240, 260)],
  [p(185, 280)],
  [p(180, 190), p(60, 190), p(55, 280)],
  [p(0, 260)],
  [p(0, 0)],
]);
const cusp = outline(p(0, 0), [[p(200, 0)], [p(200, 150)], [p(40, 60), p(170, 60), p(0, 150)], [p(0, 0)]]);
const hem = outline(p(0, 0), [[p(300, 0)], [p(260, 400)], [p(40, 400)], [p(0, 0)]]);
const clockwise: Path = [...S]
  .reverse()
  .map((s) =>
    s.kind === "line"
      ? { kind: "line", from: s.to, to: s.from }
      : { kind: "cubic", from: s.to, c1: s.c2, c2: s.c1, to: s.from },
  );

/** All shapes, in the order of the ADR table. */
export const SHAPES: readonly Shape[] = [
  { name: "S curve", path: S, mm: even(S, 10) },
  { name: "Straight side with handles on its ends", path: handles, mm: even(handles, 10) },
  { name: "Tight U, 12 mm wide", path: U, mm: even(U, 15) },
  { name: "Slot 10 x 60 mm", path: slot, mm: even(slot, 10) },
  { name: "Star", path: star, mm: even(star, 10) },
  { name: "Dart opening", path: dart, mm: even(dart, 15) },
  { name: "Sleeve cap", path: cap, mm: even(cap, 10) },
  { name: "Neckline", path: neck, mm: even(neck, 10) },
  { name: "Near-cusp curve", path: cusp, mm: even(cusp, 15) },
  { name: "Hem corner, 30 mm hem and 15 mm seams", path: hem, mm: [30, 15, 15, 15] },
  { name: "Mixed allowances on the tight U", path: U, mm: [30, 15, 10, 8, 10, 15] },
  { name: "Clockwise S curve", path: clockwise, mm: even(clockwise, 10) },
];
