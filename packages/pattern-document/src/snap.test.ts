/** What a dragged node snaps to, and in which order (FR-EDIT-03). */
import type { DocumentPiece, PatternDocument } from "@tafsila/schemas";
import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { canvasToPiece, pieceToCanvas } from "./placement";
import { snapPoint, type SnapQuery } from "./snap";

// A 200 x 100 mm rectangle at (1000, 0) on the canvas, and a small one far below it.
const rectangle = (id: string, x: number, y: number): DocumentPiece => ({
  ...squareDocument.pieces[0]!,
  id,
  placement: { x, y, rotationDeg: 0 },
  edges: [],
  notches: [],
  nodes: [
    { id: "a", at: { x: 0, y: 0 }, type: "corner" },
    { id: "b", at: { x: 200, y: 0 }, type: "corner" },
    { id: "c", at: { x: 200, y: 100 }, type: "corner" },
    { id: "d", at: { x: 0, y: 100 }, type: "corner" },
  ],
});
const doc: PatternDocument = {
  ...squareDocument,
  pieces: [rectangle("one", 1000, 0), rectangle("two", 1000, 503)],
};
const query = (x: number, y: number, more: Partial<SnapQuery> = {}): SnapQuery => ({
  pieceId: "one",
  nodeId: "a",
  at: { x, y },
  radiusMm: 3,
  gridMm: 10,
  ...more,
});

describe("snapPoint", () => {
  it("prefers a node 2 mm away to a grid line 1 mm away", () => {
    expect(snapPoint(doc, query(1198, 101))).toEqual({ kind: "point", at: { x: 1200, y: 100 }, guides: [] });
  });

  it("snaps to a node of another piece, unless that piece is hidden", () => {
    expect(snapPoint(doc, query(1001, 502))?.at).toEqual({ x: 1000, y: 503 });
    expect(snapPoint(doc, query(1101, 604, { hidden: new Set(["two"]) }))?.kind).not.toBe("middle");
    expect(snapPoint(doc, query(1101, 604))).toMatchObject({ kind: "middle", at: { x: 1100, y: 603 } });
  });

  it("finds the middle of a straight side that does not touch the moved node", () => {
    expect(snapPoint(doc, query(1201, 51))).toEqual({ kind: "middle", at: { x: 1200, y: 50 }, guides: [] });
    expect(snapPoint(doc, query(1101, 1, { gridMm: null }))).toMatchObject({ kind: "align" });
  });

  it("lines up with a node of the same piece and gives the guide", () => {
    expect(snapPoint(doc, query(1150, 98))).toEqual({
      kind: "align",
      at: { x: 1150, y: 100 },
      guides: [{ from: { x: 1200, y: 100 }, to: { x: 1150, y: 100 } }],
    });
    expect(snapPoint(doc, query(1001, 1))).toMatchObject({ at: { x: 1000, y: 0 }, guides: [{}, {}] });
  });

  it("falls back to the grid, and to nothing when the grid is off or too far", () => {
    expect(snapPoint(doc, query(1051, 41))).toEqual({ kind: "grid", at: { x: 1050, y: 40 }, guides: [] });
    expect(snapPoint(doc, query(1051, 41, { gridMm: null }))).toBeNull();
    expect(snapPoint(doc, query(1055, 45))).toBeNull();
  });

  it("refuses a place that is not a number", () => {
    expect(snapPoint(doc, query(Number.NaN, 0))).toBeNull();
  });
});

describe("placement", () => {
  it("goes to the canvas and back, also for a turned piece", () => {
    const placement = { x: 40, y: -10, rotationDeg: 90 };
    const there = pieceToCanvas(placement, { x: 10, y: 0 });
    expect(there.x).toBeCloseTo(40, 9);
    expect(there.y).toBeCloseTo(0, 9);
    const back = canvasToPiece(placement, there);
    expect(back.x).toBeCloseTo(10, 9);
    expect(back.y).toBeCloseTo(0, 9);
  });
});
