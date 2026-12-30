import type { PatternDocument } from "@tafsila/schemas";
import { patternDocumentSchema } from "@tafsila/schemas";
import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { applyCommand } from "./commands";
import { hiddenPieces, withoutPieces } from "./hidden-pieces";
import { layerToDrawOn } from "./layers";
import { nearestSide } from "./nearest-side";
import { pieceMiddle } from "./piece-edits";
import { pieceToCanvas } from "./placement";
import { isOnPiece, lineFromNodes, pieceFromNodes, rectangleNodes } from "./shapes";
import { lockDirection, snapPoint } from "./snap";
import { snapPieceToGuides } from "./snap-piece";

/** What the drawing tools of the page ask of the core (issue #552, slices B and C). */
const square = squareDocument.pieces[0]!;
const straight = [
  { id: "n0", at: { x: 50, y: 50 }, type: "corner" as const },
  { id: "n1", at: { x: 150, y: 50 }, type: "corner" as const },
];

// The document with one layer changed.
const withLayer = (id: string, changes: Partial<PatternDocument["layers"][number]>): PatternDocument => ({
  ...squareDocument,
  layers: squareDocument.layers.map((layer) => (layer.id === id ? { ...layer, ...changes } : layer)),
});

describe("lineFromNodes", () => {
  it("stores an internal line in the coordinates of its turned piece, so it stays where it was drawn", () => {
    const turned = { ...square, placement: { x: 300, y: 20, rotationDeg: 90 } };
    const line = lineFromNodes({ ...squareDocument, pieces: [turned] }, straight, "construction", turned);
    expect(line.pieceId).toBe("square");
    const back = pieceToCanvas(turned.placement, line.nodes[1]!.at);
    expect(back.x).toBeCloseTo(150, 9);
    expect(back.y).toBeCloseTo(50, 9);
    const doc = applyCommand(
      { ...squareDocument, pieces: [turned] },
      { type: "add-line", payload: { line } },
    );
    expect(doc.lines).toHaveLength(1);
    expect(lineFromNodes(doc, straight, "construction", undefined)).toMatchObject({
      id: "line-2",
      nodes: straight,
    });
  });
});

describe("isOnPiece", () => {
  it("counts the inside and the outline, not the outside", () => {
    expect(isOnPiece(square, { x: 100, y: 150 })).toBe(true);
    expect(isOnPiece(square, { x: 0, y: 150 })).toBe(true);
    expect(isOnPiece(square, { x: -5, y: 150 })).toBe(false);
  });
});

describe("layerToDrawOn", () => {
  it("takes the chosen layer of the right kind, else the first usable one", () => {
    expect(layerToDrawOn(squareDocument, "pieces", "construction")?.id).toBe("pieces");
    expect(layerToDrawOn(squareDocument, "construction", "construction")?.id).toBe("construction");
  });

  it("gives none when the layer is locked or hidden", () => {
    expect(layerToDrawOn(withLayer("pieces", { locked: true }), "pieces", undefined)).toBeNull();
    expect(layerToDrawOn(withLayer("pieces", { visible: false }), "pieces", "pieces")).toBeNull();
  });
});

describe("snapping of the drawing tools", () => {
  it("lines the next point up with the first one drawn", () => {
    const query = { at: { x: 1000, y: 501 }, radiusMm: 3, gridMm: null };
    const snap = snapPoint(squareDocument, {
      ...query,
      drawn: [{ x: 700, y: 500 }],
      from: { at: { x: 800, y: 400 } },
    });
    expect(snap).toMatchObject({
      kind: "align",
      at: { x: 1000, y: 500 },
      guides: [{ from: { x: 700, y: 500 } }],
    });
  });

  it("keeps steps of 15 degrees when asked", () => {
    const at = lockDirection({ x: 0, y: 0 }, { x: 100, y: 25 }, 15);
    expect((Math.atan2(at.y, at.x) * 180) / Math.PI).toBeCloseTo(15, 9);
  });

  it("puts a moved piece on an upright and a level guide at once", () => {
    const guides = [
      { id: "g1", axis: "x" as const, atMm: 203 },
      { id: "g2", axis: "y" as const, atMm: -2 },
      { id: "far", axis: "x" as const, atMm: 500 },
    ];
    const found = snapPieceToGuides(guides, square, 5);
    expect(found?.by).toEqual({ x: 3, y: -2 });
    expect(found?.snap.guideId).toBe("g1");
    expect(snapPieceToGuides(guides, square, 1)).toBeNull();
  });
});

describe("pieceMiddle and nearestSide", () => {
  it("does not move while the piece turns", () => {
    const before = pieceMiddle(square);
    const turned = applyCommand(squareDocument, {
      type: "rotate-piece",
      payload: { pieceId: "square", toDeg: 37 },
    });
    const after = pieceMiddle(turned.pieces[0]!);
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(1e-9);
  });

  it("does not close an open line", () => {
    const nodes = [...straight, { id: "n2", at: { x: 150, y: 150 }, type: "corner" as const }];
    expect(nearestSide({ nodes }, { x: 100, y: 100 }, "open").distanceMm).toBeCloseTo(50, 6);
    expect(nearestSide({ nodes }, { x: 100, y: 100 }).distanceMm).toBeCloseTo(0, 6);
  });
});

describe("a file without hidden pieces", () => {
  it("leaves them out also when their layer is locked, and keeps the link to the design", () => {
    const piece = pieceFromNodes(
      squareDocument,
      rectangleNodes({ x: 400, y: 0 }, { x: 500, y: 100 }),
      "pieces",
    )!;
    const two = applyCommand(withLayer("pieces", {}), { type: "add-piece", payload: { piece } });
    const doc = { ...two, layers: two.layers.map((layer) => ({ ...layer, locked: true })) };
    const hidden = hiddenPieces(doc, new Set(["square"]));
    const file = withoutPieces(doc, hidden);
    expect(file.pieces.map((p) => p.id)).toEqual([piece.id]);
    expect(file.origin).toBe(doc.origin);
    expect(file.layers).toBe(doc.layers);
    expect(patternDocumentSchema.safeParse(file).success).toBe(true);
    expect(hiddenPieces(withLayer("pieces", { visible: false }), new Set())).toHaveLength(1);
  });
});
