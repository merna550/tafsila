import type { LoneScenePiece } from "@tafsila/engine/viewer";
import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { boxOf } from "./boxes";
import { cmText } from "./cm-text";
import { foldMarks } from "./fold-marks";
import { liveLengths } from "./live-lengths";

const square = { ...squareDocument.pieces[0]!, placement: { x: 1000, y: 0, rotationDeg: 0 } };
const drawing = {
  id: "square",
  cell: { x: -15, y: -15 },
  bboxMm: { widthMm: 260, heightMm: 345 },
  edges: [{ id: "hem", d: "", lengthMm: 200, seamAllowanceMm: 30 }],
  edgeMiddles: { hem: { x: 100, y: 300 } },
} as unknown as LoneScenePiece;

describe("foldMarks", () => {
  it("gives the fold edge and a word that is not upside down", () => {
    const [fold, ...rest] = foldMarks(square);
    expect(rest).toEqual([]);
    expect(fold).toMatchObject({ id: "fold", at: { x: 0, y: 150 }, angleDeg: -90 });
    expect(fold!.d).toMatch(/^M/);
  });
});

describe("liveLengths", () => {
  it("gives the two sides at a node, on the canvas", () => {
    const lengths = liveLengths(square, drawing, { pieceId: "square", nodeId: "bottom-left" });
    expect(lengths.map(({ mm }) => mm)).toEqual([200, 300]);
    expect(lengths[0]!.at).toEqual({ x: 1100, y: 300 });
  });

  it("gives the engine's length of an edge, and nothing for a whole piece", () => {
    expect(liveLengths(square, drawing, { pieceId: "square", edgeId: "hem" })).toEqual([
      { key: "hem", at: { x: 1100, y: 300 }, mm: 200 },
    ]);
    expect(liveLengths(square, drawing, { pieceId: "square" })).toEqual([]);
  });
});

describe("boxOf", () => {
  it("puts the cut line at the place of the piece", () => {
    expect(boxOf([square], { square: drawing })).toEqual({ x: 985, y: -15, widthMm: 260, heightMm: 345 });
  });

  it("shows a sheet when no piece is drawn", () => {
    expect(boxOf([], {}).widthMm).toBeGreaterThan(0);
  });
});

describe("cmText", () => {
  it("prints one digit and no minus zero", () => {
    expect(cmText(142)).toBe("14.2");
    expect(cmText(-0.1)).toBe("0.0");
  });
});
