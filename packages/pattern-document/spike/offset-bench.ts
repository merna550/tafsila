/** Seam-allowance candidates on the 12 shapes: closed, no self-crossing, within 0.1 mm, curves kept, per-edge allowances. */
import {
  offsetPath,
  pointInPolygon,
  samplePath,
  signedArea,
  selfIntersections,
} from "@tafsila/engine/geometry";
import type { Path, Point } from "@tafsila/schemas";
import { Bezier } from "bezier-js";
import * as C2 from "clipper2-ts";
import paper from "paper";
import { PaperOffset } from "paperjs-offset";
import { cleanOffset, rawOffset } from "../src/clean-offset";
import { SHAPES, type Shape } from "./shapes";

const TOL = 0.1;
const ccwSign = (path: Path): number => (signedArea(samplePath(path)) >= 0 ? 1 : -1);
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const fine = (path: Path): Point[] => samplePath(path, 400);
/** Lines cut into 0.5 mm steps so distances are true. */
function dense(points: Point[], step = 0.5): Point[] {
  return points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length]!;
    const n = Math.max(1, Math.ceil(dist(a, b) / step));
    return Array.from({ length: n }, (_, k) => ({
      x: a.x + ((b.x - a.x) * k) / n,
      y: a.y + ((b.y - a.y) * k) / n,
    }));
  });
}
/** Distance from a point to a polyline; `slab` ignores feet on the two ends, which belong to the corner. */
function toLine(p: Point, line: Point[], slab: boolean): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i += 1) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    if (l2 === 0) continue;
    const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
    if (slab && ((i === 1 && t < 0) || (i === line.length - 1 && t > 1))) continue;
    const u = Math.min(1, Math.max(0, t));
    best = Math.min(best, dist(p, { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }));
  }
  return best;
}
/** Where two polyline sides cross, counted. */
function polyCrossings(q: Point[]): number {
  let n = 0;
  const m = q.length;
  const o = (a: Point, b: Point, c: Point): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let i = 0; i < m; i += 1)
    for (let j = i + 2; j < m; j += 1) {
      if (i === 0 && j === m - 1) continue;
      const [a, b, c, d] = [q[i]!, q[(i + 1) % m]!, q[j]!, q[(j + 1) % m]!];
      if (Math.max(a.x, b.x) < Math.min(c.x, d.x) || Math.max(c.x, d.x) < Math.min(a.x, b.x)) continue;
      if (Math.max(a.y, b.y) < Math.min(c.y, d.y) || Math.max(c.y, d.y) < Math.min(a.y, b.y)) continue;
      if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) n += 1;
    }
  return n;
}
interface Verdict {
  ok: boolean;
  note: string;
}
/** Independent check of a cut line, sampled. Uses no candidate's code. */
function check(shape: Shape, cut: Point[], crossings: number): Verdict {
  if (crossings > 0) return { ok: false, note: `${crossings} self-crossings` };
  const lines = shape.path.map((s) => fine([s]));
  const stitch = samplePath(shape.path, 60);
  let near = 0;
  let far = 0;
  const corners = shape.path.map((s) => s.to);
  for (const q of dense(cut)) {
    if (pointInPolygon(q, stitch) && Math.min(...lines.map((l) => toLine(q, l, false))) > TOL)
      return { ok: false, note: "cut line inside the stitch line" };
    const gaps = lines.map((l, i) => toLine(q, l, true) - shape.mm[i]!);
    near = Math.max(near, -Math.min(...gaps));
    const least = Math.min(...gaps);
    // Past a corner the cut line may stand off by up to the mitre limit.
    const cornerGap = Math.min(
      ...corners.map((c, i) => dist(q, c) / Math.max(shape.mm[i]!, shape.mm[(i + 1) % shape.mm.length]!)),
    );
    if (cornerGap > 4.05) far = Math.max(far, least);
  }
  // Every allowance must be inside the cut line: points just short of the allowance, straight off each segment.
  const ok = near <= TOL && far <= TOL;
  return { ok, note: `worst short ${near.toFixed(3)}, worst long ${far.toFixed(3)} mm` };
}
interface Out {
  cut: Point[];
  crossings: number;
  curves: boolean;
  segments: number;
}
const fromPath = (path: Path): Out => ({
  cut: samplePath(path, 64).slice(0, -1),
  crossings: selfIntersections(path).length,
  curves: path.some((s) => s.kind === "cubic"),
  segments: path.length,
});
const fromPoly = (cut: Point[]): Out => ({
  cut,
  crossings: polyCrossings(cut),
  curves: false,
  segments: cut.length,
});
const biggest = (polys: Point[][]): Point[] =>
  polys.reduce((a, b) => (Math.abs(signedArea(b)) > Math.abs(signedArea(a)) ? b : a));

paper.setup(new paper.Size(1000, 1000));
const CANDIDATES: Record<string, (s: Shape) => Out> = {
  "engine offsetPath as is": (s) => {
    const k = ccwSign(s.path);
    return fromPath(
      offsetPath(
        s.path,
        s.mm.map((m) => m * k),
      ),
    );
  },
  "(a) offsetPath + own clean-up": (s) => {
    const k = ccwSign(s.path);
    const r = cleanOffset(s.path, s.mm, () => {
      try {
        return offsetPath(
          s.path,
          s.mm.map((m) => m * k),
        );
      } catch {
        return null;
      }
    });
    if (!r) throw new Error("no loop");
    return fromPath(r.path);
  },
  "(b1) Clipper2 inflate": (s) => {
    const pts = samplePath(s.path, 200).slice(0, -1);
    if (ccwSign(s.path) < 0) pts.reverse();
    const out = C2.inflatePathsD(
      [pts] as never,
      Math.max(...s.mm),
      C2.JoinType.Miter,
      C2.EndType.Polygon,
      4,
      4,
    ) as unknown as Point[][];
    return fromPoly(biggest(out));
  },
  "(b2) our raw offset + Clipper2 union": (s) => {
    const flip = ccwSign(s.path) < 0;
    const path: Path = flip
      ? [...s.path]
          .reverse()
          .map((q) =>
            q.kind === "line"
              ? { kind: "line", from: q.to, to: q.from }
              : { kind: "cubic", from: q.to, c1: q.c2, c2: q.c1, to: q.from },
          )
      : s.path;
    const raw = rawOffset(path, flip ? [...s.mm].reverse() : s.mm);
    const pts = samplePath(raw, 64).slice(0, -1);
    const out = C2.unionD(
      [pts] as never,
      C2.FillRule.Positive,
      undefined as never,
      4 as never,
    ) as unknown as Point[][];
    return fromPoly(biggest(out));
  },
  "(c) paperjs-offset": (s) => {
    const path = new paper.Path({ closed: true, insert: false });
    s.path.forEach((seg, i) => {
      const prev = s.path[(i + s.path.length - 1) % s.path.length]!;
      const at = new paper.Point(seg.from.x, seg.from.y);
      const hin = prev.kind === "cubic" ? new paper.Point(prev.c2.x, prev.c2.y).subtract(at) : undefined;
      const hout = seg.kind === "cubic" ? new paper.Point(seg.c1.x, seg.c1.y).subtract(at) : undefined;
      path.add(new paper.Segment(at, hin, hout));
    });
    const out = PaperOffset.offset(path as never, Math.max(...s.mm), {
      join: "miter",
      limit: 4,
      insert: false,
    }) as unknown as paper.PathItem;
    const kids = ("children" in out && out.children?.length ? out.children : [out]) as paper.Path[];
    const best = kids.reduce((a, b) => (Math.abs(b.area) > Math.abs(a.area) ? b : a));
    const segs: Path = best.curves.map((c) =>
      c.hasHandles()
        ? {
            kind: "cubic" as const,
            from: { x: c.point1.x, y: c.point1.y },
            c1: { x: c.point1.x + c.handle1.x, y: c.point1.y + c.handle1.y },
            c2: { x: c.point2.x + c.handle2.x, y: c.point2.y + c.handle2.y },
            to: { x: c.point2.x, y: c.point2.y },
          }
        : {
            kind: "line" as const,
            from: { x: c.point1.x, y: c.point1.y },
            to: { x: c.point2.x, y: c.point2.y },
          },
    );
    const pts = segs.flatMap((q) => samplePath([q], 32).slice(0, -1));
    return {
      cut: pts,
      crossings: polyCrossings(pts),
      curves: segs.some((q) => q.kind === "cubic"),
      segments: segs.length,
    };
  },
  "(d) bezier-js": (s) => {
    const k = ccwSign(s.path);
    const pts = s.path.flatMap((q, i) => {
      if (q.kind === "line") return offsetPath([q], s.mm[i]! * k).flatMap((l) => [l.from, l.to]);
      const b = new Bezier(q.from.x, q.from.y, q.c1.x, q.c1.y, q.c2.x, q.c2.y, q.to.x, q.to.y);
      return (b.offset(-s.mm[i]! * k) as Bezier[]).flatMap((c) =>
        c.getLUT(32).map((t) => ({ x: t.x, y: t.y })),
      );
    });
    return { ...fromPoly(pts), curves: true };
  },
};
for (const [name, run] of Object.entries(CANDIDATES)) {
  let right = 0;
  let ms = 0;
  console.log(`\n## ${name}`);
  for (const shape of SHAPES) {
    let line: string;
    try {
      run(shape);
      const t = performance.now();
      const out = run(shape);
      const took = performance.now() - t;
      ms += took;
      const v = check(shape, out.cut, out.crossings);
      if (v.ok) right += 1;
      line = `${v.ok ? "OK  " : "FAIL"} ${v.note}; ${out.segments} segments, curves ${out.curves}, ${took.toFixed(1)} ms`;
    } catch (e) {
      line = `FAIL throws ${(e as { code?: string }).code ?? (e as Error).message}`;
    }
    console.log(`${shape.name.padEnd(42)} ${line}`);
  }
  console.log(`=> ${right}/12 correct, ${ms.toFixed(1)} ms in total`);
}
