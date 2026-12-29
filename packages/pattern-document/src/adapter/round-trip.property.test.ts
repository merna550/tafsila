/**
 * The round trip (FR-EDIT-02): an engine pattern opened as a document, stored as JSON and turned back is the same
 * pattern. Runs every design fixture in four bodies; `PATTERN_DOCUMENT_ALL_SIZES=1` runs the whole size matrix.
 */
import { bboxOverlap, buildScenePiece, generatePattern, renderSvg } from "@tafsila/engine";
import {
  designSpecSchema,
  type PatternResult,
  patternResultSchema,
  type Path,
  type ValidationCheck,
} from "@tafsila/schemas";
import * as fixtures from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { openPatternDocument } from "../migrate";
import { pieceToCanvas } from "../placement";
import { finishPiece, fromPatternResult, toPatternResult } from ".";

/** Largest difference of one coordinate, mm: the engine leaves rounding gaps between segments, a node has none. */
const COORDINATE_TOLERANCE_MM = 1e-9;
/** Largest difference of a printed number, mm: the last digit may round the other way. */
const PRINTED_TOLERANCE_MM = 0.0101;
/** Bodies of the normal run. */
const NORMAL_SIZES = ["size-s", "size-m", "size-xxl", "pear"];
/** Failing checks that only exist with a design: they are not part of a document. */
const DOCUMENT_CODES = /^(SEAM_MATCH|NOTCH|STRUCT|LABELS|DART)_/;

const DESIGNS = Object.entries(fixtures).filter(([, value]) => designSpecSchema.safeParse(value).success);
const SIZES = fixtures.SIZE_MATRIX.filter(
  ({ id }) => process.env["PATTERN_DOCUMENT_ALL_SIZES"] === "1" || NORMAL_SIZES.includes(id),
);

// Every coordinate of a path.
const coordinates = (path: Path): number[] =>
  path.flatMap((s) =>
    (s.kind === "line" ? [s.from, s.to] : [s.from, s.c1, s.c2, s.to]).flatMap((p) => [p.x, p.y]),
  );

// Largest difference between two lists of numbers; infinite when their lengths differ.
const largestGap = (a: readonly number[], b: readonly number[]): number =>
  a.length === b.length ? a.reduce((most, n, i) => Math.max(most, Math.abs(n - b[i]!)), 0) : Infinity;

// The failing checks a document can also have, as comparable text.
const failures = (checks: readonly ValidationCheck[]): string[] =>
  checks
    .filter((c) => c.status === "fail" && DOCUMENT_CODES.test(c.code ?? ""))
    .map((c) => `${c.code} ${(c.refs ?? []).join(" ")}`);

const NUMBER = /-?\d+(?:\.\d+)?/g;

// Compares everything the exports read.
function expectSamePattern(back: PatternResult, source: PatternResult): void {
  expect(back.pieces.map((p) => p.id)).toEqual(source.pieces.map((p) => p.id));
  back.pieces.forEach((piece, i) => {
    const original = source.pieces[i]!;
    expect(largestGap(coordinates(piece.stitchPath), coordinates(original.stitchPath))).toBeLessThanOrEqual(
      COORDINATE_TOLERANCE_MM,
    );
    expect(largestGap(coordinates(piece.cutPath), coordinates(original.cutPath))).toBeLessThanOrEqual(
      COORDINATE_TOLERANCE_MM,
    );
    expect(piece.edges).toEqual(original.edges);
    expect(piece.notches).toEqual(original.notches);
  });
  expect(failures(back.validation.checks)).toEqual(failures(source.validation.checks));
  const [ours, theirs] = [renderSvg(back), renderSvg(source)];
  expect(ours.replace(NUMBER, "#")).toBe(theirs.replace(NUMBER, "#"));
  expect(
    largestGap((ours.match(NUMBER) ?? []).map(Number), (theirs.match(NUMBER) ?? []).map(Number)),
  ).toBeLessThanOrEqual(PRINTED_TOLERANCE_MM);
}

describe("the first layout on the canvas", () => {
  it("puts no piece on top of another", () => {
    for (const [name, spec] of DESIGNS) {
      for (const { measurements } of SIZES) {
        const doc = fromPatternResult(generatePattern(spec, measurements), { title: name });
        const boxes = doc.pieces.map((piece) => {
          const { cell, bboxMm } = buildScenePiece(finishPiece(doc, piece.id)!.piece);
          const { x, y } = pieceToCanvas(piece.placement, cell);
          return { minX: x, minY: y, maxX: x + bboxMm.widthMm, maxY: y + bboxMm.heightMm };
        });
        const overlaps = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => bboxOverlap(a, b)));
        expect(overlaps, name).toEqual([]);
      }
    }
  });
});

describe("engine pattern to document and back", () => {
  it("covers the design fixtures and the chosen sizes", () => {
    expect(DESIGNS.length).toBeGreaterThanOrEqual(44);
    expect(SIZES.length).toBeGreaterThanOrEqual(NORMAL_SIZES.length);
  });

  it.each(DESIGNS)("gives %s back unchanged", (name, design) => {
    for (const size of SIZES) {
      const source = JSON.parse(JSON.stringify(generatePattern(design, size.measurements))) as PatternResult;
      const doc = openPatternDocument(JSON.parse(JSON.stringify(fromPatternResult(source, { title: name }))));
      const back = JSON.parse(JSON.stringify(toPatternResult(doc))) as PatternResult;
      // A few generated cut lines break the 0.01 mm join rule of the schema themselves (decision 548, 10).
      expect(patternResultSchema.safeParse(back).success).toBe(patternResultSchema.safeParse(source).success);
      expectSamePattern(back, source);
    }
  });
});
