/** Round trips between the engine pattern and the editable document. */
import { generatePattern } from "@tafsila/engine";
import { samplePath } from "@tafsila/engine/geometry";
import { patternDocumentSchema, patternResultSchema } from "@tafsila/schemas";
import {
  dartedBlouse,
  gatheredKneeSkirt,
  puffSleeveBlouse,
  seedDress,
  SIZE_MATRIX,
} from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { finishPiece, fromPatternResult, toPatternResult } from "./adapter";
import { applyCommand } from "./commands";

const DESIGNS = { seedDress, dartedBlouse, gatheredKneeSkirt, puffSleeveBlouse };
const SIZES = SIZE_MATRIX.filter((s) => ["size-s", "size-m", "size-xxl"].includes(s.id));

/** A value as storage keeps it: JSON writes `-0` as `0`. */
const asStored = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe("engine pattern to document and back", () => {
  it("has the three sizes", () => expect(SIZES.length).toBeGreaterThanOrEqual(3));
  for (const [name, design] of Object.entries(DESIGNS))
    for (const size of SIZES)
      it(`${name} ${size.id}`, () => {
        const result = generatePattern(design, size.measurements);
        expect(result.pieces.length).toBeGreaterThan(0);
        const doc = patternDocumentSchema.parse(fromPatternResult(result, name));
        const back = toPatternResult(doc);
        expect(patternResultSchema.safeParse(back).success).toBe(true);
        back.pieces.forEach((piece, i) => {
          const source = result.pieces[i]!;
          expect(asStored(piece.stitchPath)).toEqual(asStored(source.stitchPath));
          const a = samplePath(piece.cutPath);
          const b = samplePath(source.cutPath);
          expect(a.length).toBe(b.length);
          a.forEach((p, k) => expect(Math.hypot(p.x - b[k]!.x, p.y - b[k]!.y)).toBeLessThanOrEqual(0.01));
          expect(piece.edges).toEqual(source.edges);
          expect(piece.notches).toEqual(source.notches);
          expect(finishPiece(doc, piece.id)!.cutLine).toBe("engine");
        });
        expect(back.validation.checks.filter((c) => c.status === "fail")).toEqual(
          result.validation.checks.filter((c) => c.status === "fail" && /0[14567]$/.test(c.id)),
        );
      });
});

describe("inserting a node inside an edge", () => {
  it("keeps edges, notches, allowances and the drawn length", () => {
    const result = generatePattern(seedDress, SIZES[0]!.measurements);
    const doc = fromPatternResult(result, "x");
    const piece = doc.pieces[0]!;
    for (const node of piece.nodes) {
      const next = applyCommand(doc, {
        type: "insert-node",
        payload: { pieceId: piece.id, afterNodeId: node.id, t: 0.37, newId: "new" },
      });
      const before = finishPiece(doc, piece.id)!.piece;
      const after = finishPiece(next, piece.id)!.piece;
      expect(next.pieces[0]!.edges).toBe(piece.edges);
      expect(after.notches).toEqual(before.notches);
      expect(after.edges.map((e) => e.seamAllowanceMm)).toEqual(before.edges.map((e) => e.seamAllowanceMm));
      expect(after.bbox.widthMm).toBeCloseTo(before.bbox.widthMm, 1);
    }
  });
});
