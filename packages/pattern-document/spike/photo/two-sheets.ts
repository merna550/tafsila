/** Calibration from two loose A4 sheets whose distance nobody measured: solves the camera and where sheet 2 lies together. */
import type { Point } from "@tafsila/schemas";
import { homographyFrom, project, type Matrix3 } from "../../src/homography";
const A4: Point[] = [
  { x: 0, y: 0 },
  { x: 210, y: 0 },
  { x: 210, y: 297 },
  { x: 0, y: 297 },
];
const lay = (p: Point, [a, x, y]: number[]): Point => ({
  x: x! + p.x * Math.cos(a!) - p.y * Math.sin(a!),
  y: y! + p.x * Math.sin(a!) + p.y * Math.cos(a!),
});
/** @returns px to mm, in the frame of sheet 1. */
export function fromTwoSheets(first: Point[], second: Point[]): Matrix3 | null {
  const S = 1000; // mm and px scaled to about 1 for the solver
  const px = [...first, ...second].map((p) => ({ x: p.x / S, y: p.y / S }));
  const h0 = homographyFrom(A4.map((mm, i) => ({ px: { x: mm.x / S, y: mm.y / S }, mm: px[i]! })));
  const back = homographyFrom(A4.map((mm, i) => ({ px: px[i]!, mm: { x: mm.x / S, y: mm.y / S } })));
  if (!h0 || !back) return null;
  const s2 = px.slice(4).map((p) => project(back, p));
  const a = Math.atan2(s2[1]!.y - s2[0]!.y, s2[1]!.x - s2[0]!.x);
  let v = [...h0.slice(0, 8).map((n) => n / h0[8]), a, s2[0]!.x, s2[0]!.y];
  const unit = A4.map((p) => ({ x: p.x / S, y: p.y / S }));
  const residual = (q: number[]): number[] =>
    [...unit, ...unit.map((p) => lay(p, q.slice(8)))].flatMap((mm, i) => {
      const r = project([...q.slice(0, 8), 1] as unknown as Matrix3, mm);
      return [r.x - px[i]!.x, r.y - px[i]!.y];
    });
  const cost = (r: number[]): number => r.reduce((s, n) => s + n * n, 0);
  let damp = 1e-6;
  let r = residual(v);
  for (let k = 0; k < 40; k += 1) {
    const J = v.map((n, j) => {
      const w = [...v];
      const e = 1e-7;
      w[j] = n + e;
      return residual(w).map((q, i) => (q - r[i]!) / e);
    });
    const m = J.map((row, i) => [
      ...J.map((col, j) => row.reduce((s, n, t) => s + n * col[t]!, 0) * (i === j ? 1 + damp : 1)),
      -row.reduce((s, n, t) => s + n * r[t]!, 0),
    ]);
    const n = m.length;
    for (let c = 0; c < n; c += 1) {
      let b = c;
      for (let i = c; i < n; i += 1) if (Math.abs(m[i]![c]!) > Math.abs(m[b]![c]!)) b = i;
      [m[c], m[b]] = [m[b]!, m[c]!];
      for (let i = 0; i < n; i += 1)
        if (i !== c) {
          const f = m[i]![c]! / m[c]![c]!;
          for (let j = c; j <= n; j += 1) m[i]![j]! -= f * m[c]![j]!;
        }
    }
    const next = v.map((q, i) => q + m[i]![n]! / m[i]![i]!);
    const rn = residual(next);
    if (cost(rn) < cost(r)) {
      const gain = cost(r) - cost(rn);
      v = next;
      r = rn;
      damp /= 5;
      if (gain < 1e-18) break;
    } else damp *= 10;
  }
  const grid = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];
  return homographyFrom(
    grid.map((g) => {
      const p = project([...v.slice(0, 8), 1] as unknown as Matrix3, g);
      return { px: { x: p.x * S, y: p.y * S }, mm: { x: g.x * S, y: g.y * S } };
    }),
  );
}
