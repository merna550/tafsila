import { buildPatternScene, generatePattern, renderPrintSheet } from "@tafsila/engine";
import { designSpecSchema, type PatternResult } from "@tafsila/schemas";
import * as fixtures from "@tafsila/test-fixtures";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { toPatternResult } from "../adapter";
import { nodesToPath } from "../outline";
import { ownFileOf } from "../test-support/svg-file";
import { ImportError } from "./errors";
import { makeImportDocument, readSvgDrawing } from ".";
import { boundsOf, flattened, mapPath } from "./lines";
import { isSameLine } from "./stitch-line";
import type { AllowanceAnswer, ImportChoice, ImportedDrawing, SvgFileData } from "./types";

const DESIGNS = Object.entries(fixtures).filter(([, value]) => designSpecSchema.safeParse(value).success);
const patternOf = (spec: unknown): PatternResult =>
  generatePattern(designSpecSchema.parse(spec), fixtures.sizeM);
const choiceOf = (drawing: ImportedDrawing, allowance: AllowanceAnswer): ImportChoice => ({
  title: "Dress",
  unitMm: drawing.unitMm,
  correction: 1,
  allowance,
  pieces: drawing.pieces,
});
// How many numbers a command takes; two for the others.
const NUMBERS: Readonly<Record<string, number>> = { C: 6, Q: 4, A: 7, a: 7, Z: 0 };
const commandText = (name: string, numbers: readonly number[]): string => {
  const taken = numbers.slice(0, NUMBERS[name] ?? 2);
  // The two flags of an arc are 0 or 1.
  if (taken.length === 7) taken.splice(3, 2, Number(numbers[3]! > 0), Number(numbers[4]! > 0));
  return `${name}${taken.join(" ")}`;
};
// What happens to a file, as a word: another error than ours is its own text.
const outcomeOf = (data: SvgFileData, isWith: boolean): string => {
  try {
    const drawing = readSvgDrawing(data);
    const { document } = makeImportDocument(
      choiceOf(drawing, isWith ? { kind: "with", mm: 5 } : { kind: "without" }),
    );
    if (document) buildPatternScene(toPatternResult(document));
    return document ? "document" : "refused";
  } catch (error) {
    return error instanceof ImportError ? error.code : String(error);
  }
};

describe("our own files", () => {
  it.each(DESIGNS)("%s comes back within 0.02 mm", (_, spec) => {
    const pattern = patternOf(spec);
    const drawing = readSvgDrawing(ownFileOf(renderPrintSheet(pattern)));
    expect(drawing).toMatchObject({ isOwnFile: true, isSizeKnown: true });
    expect(drawing.pieces.map((p) => p.name)).toEqual(pattern.pieces.map((p) => p.id));
    const { document, refused } = makeImportDocument(choiceOf(drawing, { kind: "without" }));
    expect(refused).toEqual([]);
    const result = toPatternResult(document!);
    expect(buildPatternScene(result).pieces).toHaveLength(pattern.pieces.length);
    pattern.pieces.forEach((original, i) => {
      const box = boundsOf(flattened(original.stitchPath, 0.001));
      const expected = mapPath(original.stitchPath, (p) => ({ x: p.x - box.minX, y: p.y - box.minY }));
      expect(isSameLine(nodesToPath(document!.pieces[i]!.nodes), expected, 0.02)).toBe(true);
    });
  });
});

describe("any text", () => {
  const word = fc.constantFrom(
    "M",
    "L",
    "h",
    "c",
    "q",
    "a",
    "Z",
    "z",
    "scale(",
    "rotate(",
    ")",
    ",",
    " ",
    "1e308",
    "-",
    ".",
    "NaN",
    "0",
    "7",
    "100",
    "mm",
    "%",
  );
  const text = fc.oneof(
    fc.array(word, { maxLength: 30 }).map((words) => words.join(" ")),
    fc.string(),
  );
  const number = fc.oneof(
    { weight: 60, arbitrary: fc.integer({ min: -500, max: 500 }) },
    { weight: 1, arbitrary: fc.double() },
  );
  const path = fc
    .array(
      fc.tuple(
        fc.constantFrom("L", "C", "Q", "A", "l", "a", "Z", "M"),
        fc.array(number, { minLength: 7, maxLength: 7 }),
      ),
      { maxLength: 12 },
    )
    .map((commands) => `M0 0${commands.map(([name, numbers]) => commandText(name, numbers)).join("")}Z`);
  const maybe = fc.option(text, { nil: undefined });
  const file = fc.record({
    root: fc.record({
      width: fc.oneof({ weight: 4, arbitrary: fc.constant("500mm") }, text),
      height: text,
      viewBox: fc.oneof({ weight: 4, arbitrary: fc.constant("0 0 500 500") }, text),
      preserveAspectRatio: text,
    }),
    groups: fc.array(
      fc.record({ parent: fc.constant(-1), transform: fc.oneof(text, fc.constant("scale(2)")) }),
      { maxLength: 1 },
    ),
    shapes: fc.array(
      fc.record({
        tag: fc.constantFrom("path", "path", "path", "polygon", "rect", "circle", "line"),
        group: fc.constantFrom(-1, -1, -1, 0),
        transform: fc.constantFrom(
          undefined,
          undefined,
          undefined,
          undefined,
          "scale(2)",
          "rotate(30)",
          "skewX(89.999)",
          "matrix(1 1 1 1 0 0)",
          "x",
        ),
        name: maybe,
        attributes: fc.record({
          d: fc.oneof({ weight: 6, arbitrary: path }, text),
          points: text,
          width: text,
          height: text,
          r: text,
          x2: text,
        }),
      }),
      { minLength: 1, maxLength: 4 },
    ),
    leftOut: fc.constant({ texts: 0, images: 0, copies: 0, styles: 0 }),
  });

  it("gives a valid document or a known code, never another error", () => {
    const outcomes: Record<string, number> = {};
    fc.assert(
      fc.property(file, fc.boolean(), (data, isWith) => {
        const outcome = outcomeOf(data, isWith);
        outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
        expect(outcome).toMatch(/^(?:document|refused|IMPORT_[A-Z_]+)$/);
      }),
      { numRuns: 300 },
    );
    // The files are not all nonsense: a good part of them becomes a pattern.
    expect(outcomes.document).toBeGreaterThan(30);
  });
});
