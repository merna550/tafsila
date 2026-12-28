/** How far off a 50 cm measurement is, by reference, camera tilt, click error and lens distortion (2000 tries each). */
import type { Point } from "@tafsila/schemas";
import { homographyFrom, measureMm, project, scaleFrom } from "../../src/homography";
import { camera, distort } from "./camera";
import { fromTwoSheets } from "./two-sheets";
let seed = 11;
const rnd = (): number => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return (seed + 1) / 2 ** 32;
};
const gauss = (): number => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
const rect = (x: number, y: number, w: number, h: number): Point[] => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
];
// The piece lies at x 260..760, y 0..700; the photo shows about 1000 x 750 mm.
const turned = (r: Point[]): Point[] =>
  r.map((p) => {
    const a = 0.12;
    const c = r[0]!;
    return {
      x: c.x + (p.x - c.x) * Math.cos(a) - (p.y - c.y) * Math.sin(a),
      y: c.y + (p.x - c.x) * Math.sin(a) + (p.y - c.y) * Math.cos(a),
    };
  });
const REFS = {
  "A4 beside the piece": rect(0, 200, 210, 297),
  "A3 beside the piece": rect(-90, 150, 297, 420),
  "Two A4 sheets, positions unknown": [...rect(0, 0, 210, 297), ...turned(rect(780, 400, 210, 297))],
  "Rectangle 80 x 70 cm round the piece": rect(100, 0, 800, 700),
};
const LINES: [Point, Point][] = [
  [
    { x: 270, y: 100 },
    { x: 770, y: 100 },
  ],
  [
    { x: 500, y: 100 },
    { x: 500, y: 600 },
  ],
  [
    { x: 760, y: 120 },
    { x: 760, y: 620 },
  ],
  [
    { x: 300, y: 650 },
    { x: 653.6, y: 296.4 },
  ],
];
const report = (errors: number[]): string => {
  const s = errors.sort((a, b) => a - b);
  return `p50 ${s[Math.floor(s.length / 2)]!.toFixed(1)}  p95 ${s[Math.floor(s.length * 0.95)]!.toFixed(1)} mm`;
};
function trial(ref: Point[], tilt: number, click: number, k1: number): string {
  const cam = camera(tilt, { x: 480, y: 350 }, 760);
  const see = (p: Point): Point => {
    const q = distort(project(cam, p), k1);
    return { x: q.x + gauss() * click, y: q.y + gauss() * click };
  };
  const errors: number[] = [];
  for (let i = 0; i < 2000; i += 1) {
    const h =
      ref.length === 8
        ? fromTwoSheets(ref.slice(0, 4).map(see), ref.slice(4).map(see))!
        : homographyFrom(ref.map((mm) => ({ mm, px: see(mm) })))!;
    const [a, b] = LINES[i % LINES.length]!;
    errors.push(Math.abs(measureMm(h, [see(a), see(b)]) - 500));
  }
  return report(errors);
}
for (const [name, ref] of Object.entries(REFS))
  for (const tilt of [0, 15, 30])
    console.log(
      name.padEnd(38),
      `tilt ${tilt}`.padEnd(8),
      "| click 1 px:",
      trial(ref, tilt, 1, 0),
      "| 3 px:",
      trial(ref, tilt, 3, 0),
      "| 0.3 px:",
      trial(ref, tilt, 0.3, 0),
    );
console.log("\nLens distortion, tilt 15, click 1 px");
for (const [name, ref] of Object.entries(REFS))
  console.log(
    name.padEnd(38),
    ...[0.002, 0.005, 0.01, 0.02].map((k) => `| k1 ${k}: ${trial(ref, 15, 1, k)}`),
  );
console.log("\nTwo-point scale from the long side of an A4, click 1 px");
for (const tilt of [0, 2, 5, 10, 15]) {
  const cam = camera(tilt, { x: 480, y: 350 }, 760);
  const errors: number[] = [];
  const see = (p: Point): Point => {
    const q = project(cam, p);
    return { x: q.x + gauss(), y: q.y + gauss() };
  };
  for (let i = 0; i < 2000; i += 1) {
    const [a, b] = LINES[i % LINES.length]!;
    errors.push(
      Math.abs(
        measureMm(scaleFrom(see({ x: 0, y: 200 }), see({ x: 0, y: 497 }), 297)!, [see(a), see(b)]) - 500,
      ),
    );
  }
  console.log(`tilt ${tilt}`.padEnd(8), report(errors));
}
