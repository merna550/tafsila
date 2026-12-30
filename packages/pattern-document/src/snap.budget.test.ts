/**
 * Speed of snapping (issue #552): it runs on every move of the pointer, so on the seed dress with 50 lines and 20 guides
 * its p95 stays under 4 ms. A normal test, because `vitest bench` cannot fail a build.
 */
import { generatePattern } from "@tafsila/engine";
import type { DocumentLine, PatternDocument } from "@tafsila/schemas";
import { seedDress, sizeM } from "@tafsila/test-fixtures";
import { expect, it } from "vitest";
import { fromPatternResult } from "./adapter";
import { pieceToCanvas } from "./placement";
import { smoothNodes } from "./shapes";
import { snapPoint } from "./snap";

/** The budget in ms for the code as shipped. */
const BUDGET_P95_MS = 4;
/** v8 coverage makes the code several times slower and CI runners are shared; no wall-clock limit below 100 ms there. */
const COVERAGE_BUDGET_MS = 100;
/** Untimed runs first, so the JIT has compiled the code. */
const WARM_UPS = 50;

const dress = fromPatternResult(generatePattern(seedDress, sizeM), { title: "Dress" });
// Long curves over the whole drawing; the last two lie on each other, the slowest case.
const lines = Array.from({ length: 50 }, (_, i): DocumentLine => {
  const y = 20 * Math.min(i, 48);
  const nodes = smoothNodes(
    [0, 300, 600, 900].map((x, k) => ({ x, y: k % 2 === 0 ? y : y + 150 })),
    "open",
  );
  return { id: `l${i}`, layerId: "construction", nodes };
});
const guides = Array.from({ length: 20 }, (_, i) => ({
  id: `g${i}`,
  axis: i % 2 === 0 ? ("x" as const) : ("y" as const),
  atMm: 40 * i,
}));
const doc: PatternDocument = { ...dress, lines, guides };

it("snaps within 4 ms on a full drawing", () => {
  const [piece] = [...dress.pieces].sort((a, b) => b.nodes.length - a.nodes.length);
  // Along the outline of the largest piece and along the two curves on each other.
  const places = [
    ...piece!.nodes.map((n) => pieceToCanvas(piece!.placement, n.at)),
    ...lines[48]!.nodes.map((n) => n.at),
    ...Array.from({ length: 60 }, (_, i) => ({ x: 15 * i, y: 960 + 2 * i })),
  ];
  const run = (i: number): number => {
    const { x, y } = places[i % places.length]!;
    const start = performance.now();
    snapPoint(doc, {
      pieceId: piece!.id,
      nodeId: piece!.nodes[0]!.id,
      at: { x: x + 4, y: y + 4 },
      radiusMm: 8,
      gridMm: 10,
    });
    return performance.now() - start;
  };
  for (let i = 0; i < WARM_UPS; i += 1) run(i);
  const sorted = Array.from({ length: 3 * places.length }, (_, i) => run(i)).sort((a, b) => a - b);
  const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1];
  expect(p95).toBeLessThan(process.env["COVERAGE_RUN"] === "1" ? COVERAGE_BUDGET_MS : BUDGET_P95_MS);
});
