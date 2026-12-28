/** Random free-hand outlines: our clean-up against Clipper2 joining the same raw offset (area must agree). */
import { samplePath, selfIntersections, signedArea, offsetPath, isClosed } from "@tafsila/engine/geometry";
import type { Path, Point } from "@tafsila/schemas";
import * as C2 from "clipper2-ts";
import { cleanOffset, rawOffset } from "../src/clean-offset";

let seed = 541;
const rnd = (): number => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const between = (a: number, b: number): number => a + rnd() * (b - a);
/** A closed outline of 4 to 9 nodes round a centre, two thirds of its sides curved. */
function random(): Path {
  const n = 4 + Math.floor(rnd() * 6);
  const pts: Point[] = Array.from({ length: n }, (_, i) => {
    const a = ((i + between(-0.3, 0.3)) / n) * 2 * Math.PI;
    const r = between(60, 260);
    return { x: r * Math.cos(a), y: r * Math.sin(a) };
  });
  return pts.map((from, i) => {
    const to = pts[(i + 1) % n]!;
    if (rnd() < 0.33) return { kind: "line", from, to };
    const near = (p: Point): Point => ({ x: p.x + between(-90, 90), y: p.y + between(-90, 90) });
    return { kind: "cubic", from, c1: near(from), c2: near(to), to };
  });
}
const tally = {
  shapes: 0,
  engineOnly: 0,
  cleaned: 0,
  engineWrong: 0,
  none: 0,
  crossing: 0,
  open: 0,
  areaOff: 0,
};
let worst = 0;
const times: number[] = [];
while (tally.shapes < 2000) {
  const path = random();
  try {
    if (selfIntersections(path).length > 0) continue;
  } catch {
    continue;
  }
  const area = signedArea(samplePath(path, 100));
  if (area < 5000) continue;
  tally.shapes += 1;
  const mm = 10;
  const t = performance.now();
  const r = cleanOffset(
    path,
    path.map(() => mm),
    () => {
      try {
        return offsetPath(path, mm);
      } catch {
        tally.engineWrong += 1;
        return null;
      }
    },
  );
  times.push(performance.now() - t);
  if (!r) {
    tally.none += 1;
    if (tally.none === 1)
      (await import("node:fs")).writeFileSync(
        "/tmp/claude-0/s/729539920554/scratchpad/none.json",
        JSON.stringify(path),
      );
    continue;
  }
  if (r.method === "engine") tally.engineOnly += 1;
  else tally.cleaned += 1;
  if (!isClosed(r.path)) tally.open += 1;
  try {
    if (selfIntersections(r.path).length > 0) tally.crossing += 1;
  } catch {
    tally.crossing += 1;
  }
  if (r.method === "engine") continue;
  // Same raw offset and corners, joined by Clipper2: any difference is a mistake in our loop removal.
  const out = C2.unionD(
    [
      samplePath(
        rawOffset(
          path,
          path.map(() => mm),
        ),
        32,
      ).slice(0, -1),
    ] as never,
    C2.FillRule.Positive,
    undefined as never,
    5 as never,
  ) as unknown as Point[][];
  const ref = Math.max(...out.map((p) => signedArea(p)));
  const mine = signedArea(samplePath(r.path, 64));
  const off = Math.abs(mine - ref) / ref;
  worst = Math.max(worst, off);
  if (off > 0.002) {
    tally.areaOff += 1;
    if (off > 0.01 || tally.areaOff <= 5)
      console.log(`shape ${tally.shapes} ${r.method}: area ${mine.toFixed(0)} against ${ref.toFixed(0)} mm2`);
  }
}
times.sort((a, b) => a - b);
console.log(
  tally,
  `worst area difference ${(worst * 100).toFixed(2)}%`,
  `p50 ${times[1000]!.toFixed(1)} ms, p95 ${times[1900]!.toFixed(1)} ms, max ${times[1999]!.toFixed(1)} ms`,
);
