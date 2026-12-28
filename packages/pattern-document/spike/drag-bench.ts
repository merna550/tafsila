/** Real patterns: move each node of the fixture pieces by up to 30 mm and finish the piece, as one drag step does. */
import { generatePattern } from "@tafsila/engine";
import { selfIntersections } from "@tafsila/engine/geometry";
import { dartedBlouse, gatheredKneeSkirt, puffSleeveBlouse, seedDress, sizeM } from "@tafsila/test-fixtures";
import { finishPiece, fromPatternResult, toPatternResult } from "../src/adapter";
import { applyCommand } from "../src/commands";

let seed = 7;
const rnd = (): number => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
for (const [name, design] of Object.entries({
  seedDress,
  dartedBlouse,
  gatheredKneeSkirt,
  puffSleeveBlouse,
})) {
  const doc = fromPatternResult(generatePattern(design, sizeM), name);
  const times: number[] = [];
  const count = { engine: 0, cleaned: 0, failed: 0, stitchCrossed: 0 };
  for (let round = 0; round < 12; round += 1)
    for (const piece of doc.pieces)
      for (const node of piece.nodes) {
        const to = { x: node.at.x + (rnd() - 0.5) * 60, y: node.at.y + (rnd() - 0.5) * 60 };
        const next = applyCommand(doc, {
          type: "move-node",
          payload: { pieceId: piece.id, nodeId: node.id, to },
        });
        const t = performance.now();
        const done = finishPiece(next, piece.id)!;
        times.push(performance.now() - t);
        let crossed = false;
        try {
          crossed = selfIntersections(done.piece.stitchPath).length > 0;
        } catch {
          crossed = true;
        }
        if (crossed) count.stitchCrossed += 1;
        else count[done.cutLine] += 1;
      }
  times.sort((a, b) => a - b);
  const q = (p: number): string => times[Math.floor(times.length * p)]!.toFixed(1);
  const t = performance.now();
  toPatternResult(doc);
  console.log(
    name,
    `${doc.pieces.length} pieces, ${doc.pieces.reduce((s, p) => s + p.nodes.length, 0)} nodes, ${times.length} moves`,
    count,
    `one piece p50 ${q(0.5)} p95 ${q(0.95)} max ${times.at(-1)!.toFixed(1)} ms; whole document ${(performance.now() - t).toFixed(0)} ms`,
  );
}
