import type { PatternDocument } from "@tafsila/schemas";
import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import {
  hasSameDrawing,
  isDrawnByOtherEngine,
  isEditedByHand,
  keepSelection,
  newNodeId,
  nudgeCommand,
  removeCommand,
} from "./editor-state";

const pieceId = "square";
const square = squareDocument.pieces[0]!;
const withMore: PatternDocument = {
  ...squareDocument,
  guides: [{ id: "g1", axis: "x", atMm: 50 }],
  lines: [
    {
      id: "l1",
      layerId: "construction",
      nodes: [
        { id: "n0", at: { x: 0, y: 0 }, type: "corner" },
        { id: "n1", at: { x: 10, y: 0 }, type: "corner" },
      ],
    },
  ],
};

describe("keepSelection", () => {
  it("keeps what exists and drops the rest", () => {
    const chosen = { pieceId, nodeId: "top-right" };
    expect(keepSelection(squareDocument, chosen)).toBe(chosen);
    expect(keepSelection(squareDocument, { pieceId, nodeId: "gone" })).toEqual({ pieceId });
    expect(keepSelection(squareDocument, { pieceId, edgeId: "gone" })).toEqual({ pieceId });
    expect(keepSelection(squareDocument, { pieceId: "gone" })).toBeNull();
    expect(keepSelection(squareDocument, null)).toBeNull();
  });
});

describe("keepSelection of lines, guides and layers", () => {
  it("drops what is gone or on a hidden layer", () => {
    expect(keepSelection(withMore, { guideId: "g1" })).toEqual({ guideId: "g1" });
    expect(keepSelection(squareDocument, { guideId: "g1" })).toBeNull();
    expect(keepSelection(withMore, { lineId: "l1", nodeId: "gone" })).toEqual({ lineId: "l1" });
    const layers = withMore.layers.map((layer) => ({ ...layer, visible: false }));
    expect(keepSelection({ ...withMore, layers }, { pieceId })).toBeNull();
  });
});

describe("removeCommand", () => {
  it("removes a node before its piece, and never an edge", () => {
    expect(removeCommand({ pieceId, nodeId: "a" })?.type).toBe("remove-node");
    expect(removeCommand({ pieceId })?.type).toBe("remove-piece");
    expect(removeCommand({ lineId: "l1" })?.type).toBe("remove-line");
    expect(removeCommand({ guideId: "g1" })?.type).toBe("remove-guide");
    expect(removeCommand({ pieceId, edgeId: "hem" })).toBeNull();
    expect(removeCommand(null)).toBeNull();
  });
});

describe("unsaved and edited", () => {
  it("knows a drawing that left its design", () => {
    const origin = { kind: "engine", engineVersion: "1", createdFrom: "x", detached: false } as const;
    const doc: PatternDocument = { ...squareDocument, origin };
    expect(isEditedByHand(doc)).toBe(false);
    expect(isEditedByHand({ ...doc, origin: { ...origin, detached: true } })).toBe(true);
    expect(isEditedByHand({ ...doc, origin: { kind: "import", fileType: "svg", scale: 1 } })).toBe(false);
  });

  it("knows a drawing made by another engine than its version", () => {
    const origin = { kind: "engine", engineVersion: "2", createdFrom: "x", detached: false } as const;
    expect(isDrawnByOtherEngine({ ...squareDocument, origin }, "2")).toBe(false);
    expect(isDrawnByOtherEngine({ ...squareDocument, origin }, "1")).toBe(true);
    expect(isDrawnByOtherEngine(squareDocument, "1")).toBe(false);
  });
});

describe("hasSameDrawing", () => {
  it("ignores the place of the piece and sees a moved node", () => {
    expect(hasSameDrawing(square, { ...square, placement: { x: 9, y: 9, rotationDeg: 0 } })).toBe(true);
    expect(hasSameDrawing(square, { ...square, nodes: [...square.nodes] })).toBe(false);
    expect(hasSameDrawing(square, { ...square, name: { ar: "جيب", en: "Pocket" } })).toBe(false);
    expect(hasSameDrawing(undefined, square)).toBe(false);
  });
});

describe("newNodeId", () => {
  it("gives an id the piece does not have", () => {
    const nodes = square.nodes.map((n, i) => ({ ...n, id: `n${i + 1}` }));
    expect(newNodeId({ ...square, nodes })).toBe("n6");
  });
});

describe("nudgeCommand", () => {
  const by = { x: 1, y: 0 };
  it("moves the node when one is chosen, else the piece, and nothing for an edge", () => {
    expect(nudgeCommand(squareDocument, { pieceId, nodeId: "top-right" }, by)).toEqual({
      type: "move-node",
      payload: { pieceId, nodeId: "top-right", to: { x: 201, y: 0 } },
    });
    expect(nudgeCommand(squareDocument, { pieceId }, by)?.type).toBe("move-piece");
    expect(nudgeCommand(squareDocument, { pieceId, edgeId: "side" }, by)).toBeNull();
    expect(nudgeCommand(squareDocument, null, by)).toBeNull();
  });

  it("follows the screen when the piece is turned", () => {
    const turned = { ...square, placement: { x: 0, y: 0, rotationDeg: 90 } };
    const command = nudgeCommand(
      { ...squareDocument, pieces: [turned] },
      { pieceId, nodeId: "top-right" },
      by,
    );
    expect(command).toMatchObject({ type: "move-node", payload: { to: { x: 200, y: -1 } } });
  });

  it("moves a guide only across itself, and a line whole", () => {
    expect(nudgeCommand(withMore, { guideId: "g1" }, by)).toEqual({
      type: "move-guide",
      payload: { guideId: "g1", atMm: 51 },
    });
    expect(nudgeCommand(withMore, { guideId: "g1" }, { x: 0, y: 1 })).toBeNull();
    expect(nudgeCommand(withMore, { lineId: "l1" }, by)).toEqual({
      type: "move-line",
      payload: { lineId: "l1", by },
    });
  });
});
