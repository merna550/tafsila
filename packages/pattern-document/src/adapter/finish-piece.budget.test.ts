/**
 * Speed of the cut line while a node moves (FR-EDIT-03): the p95 of `finishPiece` on the piece with the most nodes of
 * all fixtures stays under 50 ms. A normal test, because `vitest bench` cannot fail a build.
 */
import { generatePattern } from "@tafsila/engine";
import { peterPanBlouse, sizeM } from "@tafsila/test-fixtures";
import { expect, it } from "vitest";
import { finishPiece, fromPatternResult } from ".";

/** The FR-EDIT-03 budget in ms for the code as shipped. */
const BUDGET_P95_MS = 50;
/** v8 coverage makes the code several times slower and CI runners are shared, so the guard allows that much more. */
const COVERAGE_FACTOR = 6;
/** Untimed runs first, so the JIT has compiled the code. */
const WARM_UPS = 10;
/** Timed runs. */
const RUNS = 40;

it("finishes the piece with the most nodes within 50 ms", () => {
  const doc = fromPatternResult(generatePattern(peterPanBlouse, sizeM), { title: "Blouse" });
  const [piece] = [...doc.pieces].sort((a, b) => b.nodes.length - a.nodes.length);
  expect(piece!.nodes.length).toBeGreaterThan(100);
  const run = (): number => {
    const start = performance.now();
    finishPiece(doc, piece!.id);
    return performance.now() - start;
  };
  for (let i = 0; i < WARM_UPS; i += 1) run();
  const sorted = Array.from({ length: RUNS }, run).sort((a, b) => a - b);
  const isInstrumented = process.env["COVERAGE_RUN"] === "1";
  expect(sorted[Math.ceil(0.95 * RUNS) - 1]).toBeLessThan(
    isInstrumented ? BUDGET_P95_MS * COVERAGE_FACTOR : BUDGET_P95_MS,
  );
});
