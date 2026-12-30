/** Drawn shapes and the pieces made of them, through the real cut line (FR-EDIT-06). */
import { bbox, samplePath } from "@tafsila/engine/geometry";
import { expectSvgSnapshot } from "@tafsila/engine/testing";
import type { DocumentNode, PatternDocument, Point } from "@tafsila/schemas";
import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { toPatternResult } from "./adapter";
import { applyCommand } from "./commands";
import { nodesToPath } from "./outline";
import { circleNodes, pieceFromNodes, rectangleNodes, smoothNodes } from "./shapes";

const blank: PatternDocument = {
  ...squareDocument,
  pieces: [],
  settings: { seamAllowanceMm: { ...squareDocument.settings.seamAllowanceMm, other: 10 } },
};
// Corner nodes at some points.
const corners = (...points: [number, number][]): DocumentNode[] =>
  points.map(([x, y], i) => ({ id: `n${i}`, at: { x, y }, type: "corner" }));
// A document with one drawn piece.
const drawn = (nodes: readonly DocumentNode[]): PatternDocument =>
  applyCommand(blank, { type: "add-piece", payload: { piece: pieceFromNodes(blank, nodes, "pieces")! } });
// Size of the cut line.
const cutSize = (doc: PatternDocument): [number, number] => {
  const box = bbox(samplePath(toPatternResult(doc).pieces[0]!.cutPath));
  return [box.maxX - box.minX, box.maxY - box.minY];
};
// Codes of the failing checks.
const failCodes = (doc: PatternDocument): (string | undefined)[] =>
  toPatternResult(doc)
    .validation.checks.filter((c) => c.status === "fail")
    .map((c) => c.code);

describe("a rectangle", () => {
  const doc = drawn(rectangleNodes({ x: 300, y: 350 }, { x: 100, y: 50 }));
  const [piece] = doc.pieces;

  it("becomes a piece placed at its top left corner, with one edge per side", () => {
    expect(piece).toMatchObject({
      id: "piece-1",
      name: { ar: "قطعة 1", en: "Piece 1" },
      placement: { x: 100, y: 50, rotationDeg: 0 },
      cut: { quantity: 1, onFold: false, fabric: "main" },
      grainLine: [
        { x: 100, y: 60 },
        { x: 100, y: 240 },
      ],
    });
    expect(piece!.nodes.map((n) => n.at)).toEqual([
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 300 },
      { x: 0, y: 300 },
    ]);
    expect(piece!.edges.map((e) => [e.fromNode, e.toNode, e.kind])).toEqual([
      ["n0", "n1", "other"],
      ["n1", "n2", "other"],
      ["n2", "n3", "other"],
      ["n3", "n0", "other"],
    ]);
  });

  it("of 200 x 300 mm is cut at 220 x 320 mm with 1 cm of allowance, and passes every check", () => {
    const [width, height] = cutSize(doc);
    expect(width).toBeCloseTo(220, 6);
    expect(height).toBeCloseTo(320, 6);
    expect(failCodes(doc)).toEqual([]);
  });
});

describe("a circle", () => {
  const middle: Point = { x: 500, y: 400 };

  it("stays within 0.03 mm of a radius of 100 mm", () => {
    for (const p of samplePath(nodesToPath(circleNodes(middle, 100))))
      expect(Math.abs(Math.hypot(p.x - middle.x, p.y - middle.y) - 100)).toBeLessThan(0.03);
  });

  it("becomes a piece that passes every check", () => {
    const doc = drawn(circleNodes(middle, 100));
    expect(doc.pieces[0]!.placement).toMatchObject({ x: 400, y: 300 });
    expect(cutSize(doc)[0]).toBeCloseTo(220, 1);
    expect(failCodes(doc)).toEqual([]);
  });
});

describe("a smooth curve", () => {
  const points = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 200, y: 100 },
  ];

  it("goes through its points with handles along the neighbours, and none at open ends", () => {
    const [first, middle, last] = smoothNodes(points, "open");
    expect(first).toEqual({ id: "n0", at: points[0], type: "corner" });
    expect(last).toEqual({ id: "n2", at: points[2], type: "corner" });
    expect(middle!.type).toBe("smooth");
    expect(middle!.in!.x).toBeCloseTo(66.67, 2);
    expect(middle!.in!.y).toBeCloseTo(-16.67, 2);
    expect(middle!.out!.x).toBeCloseTo(133.33, 2);
    expect(middle!.out!.y).toBeCloseTo(16.67, 2);
  });

  it("has handles everywhere when it is closed, except where the neighbours are in one place", () => {
    expect(smoothNodes(points, "closed").every((n) => n.in && n.out)).toBe(true);
    const back = smoothNodes([points[0]!, points[1]!, points[0]!], "open");
    expect(back[1]).toEqual({ id: "n1", at: points[1], type: "corner" });
  });
});

describe("a drawn piece", () => {
  it("takes the next free number, also when a piece only has the name", () => {
    const named = { ...squareDocument.pieces[0]!, id: "x", name: { ar: "قطعة 2", en: "Back" } };
    const doc = { ...drawn(rectangleNodes({ x: 0, y: 0 }, { x: 50, y: 50 })) };
    const next = pieceFromNodes(
      { ...doc, pieces: [...doc.pieces, named] },
      rectangleNodes({ x: 0, y: 0 }, { x: 50, y: 50 }),
      "pieces",
    );
    expect(next).toMatchObject({ id: "piece-3", name: { en: "Piece 3" } });
  });

  it("may be drawn anticlockwise", () => {
    const doc = drawn(rectangleNodes({ x: 0, y: 0 }, { x: 200, y: 300 }).toReversed());
    expect(cutSize(doc)[0]).toBeCloseTo(220, 6);
    expect(failCodes(doc)).toEqual([]);
  });

  it("that crosses itself is kept and reported", () => {
    // Both halves have the same size, so its signed area is 0.
    const bow = corners([0, 0], [200, 200], [200, 0], [0, 200]);
    expect(failCodes(drawn(bow))).toContain("STRUCT_SELF_INTERSECTION");
  });

  it("of two curves is accepted, as a circle cut in half", () => {
    const [top, , bottom] = circleNodes({ x: 0, y: 0 }, 100);
    const lens = [
      { ...top!, in: { x: -100, y: -100 }, out: { x: 100, y: -100 } },
      { ...bottom!, in: { x: 100, y: 100 }, out: { x: -100, y: 100 } },
    ];
    expect(pieceFromNodes(blank, lens, "pieces")).not.toBeNull();
    expect(pieceFromNodes(blank, [top!, { ...bottom!, out: undefined }], "pieces")).not.toBeNull();
  });

  it.each([
    ["no node", []],
    ["two corners", corners([0, 0], [100, 0])],
    ["no area", corners([0, 0], [100, 100], [200, 200])],
    ["less than 1 cm²", corners([0, 0], [9.9, 0], [9.9, 10], [0, 10])],
  ])("is refused with %s", (_name, nodes) => {
    expect(pieceFromNodes(blank, nodes, "pieces")).toBeNull();
  });

  it("of exactly 1 cm² is accepted", () => {
    expect(pieceFromNodes(blank, corners([0, 0], [10, 0], [10, 10], [0, 10]), "pieces")).not.toBeNull();
  });

  it("with a curved side is drawn with its cut line", async () => {
    const [topLeft, topRight, bottomRight, bottomLeft] = rectangleNodes({ x: 0, y: 0 }, { x: 300, y: 400 });
    const nodes = [
      topLeft!,
      { ...topRight!, out: { x: 220, y: 130 } },
      { ...bottomRight!, in: { x: 220, y: 270 } },
      bottomLeft!,
    ];
    await expectSvgSnapshot(toPatternResult(drawn(nodes)));
  });
});
