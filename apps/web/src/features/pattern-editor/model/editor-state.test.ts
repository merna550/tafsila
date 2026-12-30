import type { PatternDocument } from "@tafsila/schemas";
import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import {
  hasSameLines,
  isDrawnByOtherEngine,
  isEditedByHand,
  keepSelection,
  newNodeId,
  nudgeCommand,
} from "./editor-state";

const pieceId = "square";
const square = squareDocument.pieces[0]!;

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

describe("hasSameLines", () => {
  it("ignores the place of the piece and sees a moved node", () => {
    expect(hasSameLines(square, { ...square, placement: { x: 9, y: 9, rotationDeg: 0 } })).toBe(true);
    expect(hasSameLines(square, { ...square, nodes: [...square.nodes] })).toBe(false);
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
});
