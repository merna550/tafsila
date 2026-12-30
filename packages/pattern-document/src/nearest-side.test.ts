/** The place on an outline a double click means. */
import { squareDocument } from "@tafsila/test-fixtures";
import type { DocumentPiece } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { insertNode } from "./node-edits";
import { nearestSide, sideLengthMm } from "./nearest-side";
import { nodesToPath } from "./outline";
import { pathLength } from "@tafsila/engine/geometry";

const piece: DocumentPiece = {
  ...squareDocument.pieces[0]!,
  edges: [],
  notches: [],
  nodes: [
    { id: "a", at: { x: 0, y: 0 }, type: "corner" },
    { id: "b", at: { x: 200, y: 0 }, out: { x: 260, y: 30 }, type: "corner" },
    { id: "c", at: { x: 200, y: 100 }, in: { x: 260, y: 70 }, type: "corner" },
  ],
};

describe("nearestSide", () => {
  it("finds the place on a straight side", () => {
    const place = nearestSide(piece, { x: 51.3, y: -4 });
    expect(place.afterNodeId).toBe("a");
    expect(place.t).toBeCloseTo(51.3 / 200, 4);
    expect(place.distanceMm).toBeCloseTo(4, 4);
  });

  it("finds the place on a curve, and a node inserted there is on it", () => {
    const place = nearestSide(piece, { x: 250, y: 50 });
    expect(place.afterNodeId).toBe("b");
    expect(place.t).toBeCloseTo(0.5, 3);
    const node = insertNode(piece, { ...place, newId: "new" }, "closed").nodes.find((n) => n.id === "new")!;
    expect(node.at.x).toBeCloseTo(245, 1);
  });
});

describe("sideLengthMm", () => {
  it("measures lines and curves like the engine", () => {
    for (const side of nodesToPath(piece.nodes))
      expect(sideLengthMm(side)).toBeCloseTo(pathLength([side]), 1);
  });
});
