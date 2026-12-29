/** Each command on the hand-made square, and every refusal of decision 548. */
import {
  PATTERN_DOCUMENT_MAX_NODES,
  type DocumentNode,
  type DocumentPiece,
  type PatternDocument,
} from "@tafsila/schemas";
import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { applyCommand, type EditorCommand } from "./commands";

const pieceId = "square";
const [square] = squareDocument.pieces as [DocumentPiece];

// The square with some nodes changed, by id.
const withNodes = (changes: Record<string, Partial<DocumentNode>>): PatternDocument => ({
  ...squareDocument,
  pieces: [{ ...square, nodes: square.nodes.map((n) => ({ ...n, ...changes[n.id] })) }],
});

// A node of the first piece.
const nodeOf = (doc: PatternDocument, id: string): DocumentNode =>
  doc.pieces[0]!.nodes.find((n) => n.id === id)!;

// Runs a command and returns one node after it.
const nodeAfter = (doc: PatternDocument, command: EditorCommand, id: string): DocumentNode =>
  nodeOf(applyCommand(doc, command), id);

// A smooth node in the middle of the top, with a 10 mm handle before it and a 20 mm one after it.
const curvedTop = (type: DocumentNode["type"]): PatternDocument =>
  withNodes({ "top-middle": { in: { x: 90, y: 0 }, out: { x: 120, y: 0 }, type } });

describe("move-piece", () => {
  const moved = applyCommand(squareDocument, {
    type: "move-piece",
    payload: { pieceId, to: { x: 30, y: -5 } },
  });

  it("changes only where the piece lies, whatever the distance", () => {
    expect(moved.pieces[0]).toEqual({ ...square, placement: { ...square.placement, x: 30, y: -5 } });
    const far = applyCommand(squareDocument, {
      type: "move-piece",
      payload: { pieceId, to: { x: 1e6, y: 0 } },
    });
    expect(far.pieces[0]!.placement.x).toBe(1e6);
  });

  it("does nothing for the same place or a place that is not a number", () => {
    const { x, y } = square.placement;
    for (const to of [
      { x, y },
      { x: Number.NaN, y },
      { x, y: Infinity },
    ]) {
      expect(applyCommand(squareDocument, { type: "move-piece", payload: { pieceId, to } })).toBe(
        squareDocument,
      );
    }
  });

  it("keeps an engine document linked to its design", () => {
    const origin = { kind: "engine", engineVersion: "1", createdFrom: "x", detached: false } as const;
    const doc: PatternDocument = { ...squareDocument, origin };
    const next = applyCommand(doc, { type: "move-piece", payload: { pieceId, to: { x: 1, y: 1 } } });
    expect(next.origin).toBe(origin);
  });
});

describe("move-node", () => {
  it("moves the handles and a dart leg on the node with it, and nothing else", () => {
    const dart = {
      id: "d",
      edgeId: "side",
      apex: { x: 150, y: 50 },
      legs: [
        { x: 200, y: 0.005 },
        { x: 210, y: 40 },
      ] as [{ x: number; y: number }, { x: number; y: number }],
    };
    const doc: PatternDocument = { ...squareDocument, pieces: [{ ...square, darts: [dart] }] };
    const next = applyCommand(doc, {
      type: "move-node",
      payload: { pieceId, nodeId: "top-right", to: { x: 210, y: -5 } },
    });
    expect(nodeOf(next, "top-right")).toMatchObject({ at: { x: 210, y: -5 }, out: { x: 250, y: 95 } });
    expect(next.pieces[0]!.darts[0]!.legs).toEqual([
      { x: 210, y: -4.995 },
      { x: 210, y: 40 },
    ]);
    expect(next.pieces[0]!.darts[0]!.apex).toEqual(dart.apex);
    expect(next.pieces[0]!.nodes.filter((n) => n.id !== "top-right")).toEqual(
      square.nodes.filter((n) => n.id !== "top-right"),
    );
    expect(doc.pieces[0]!.nodes).toEqual(square.nodes);
  });
});

describe("move-handle", () => {
  const command: EditorCommand = {
    type: "move-handle",
    payload: { pieceId, nodeId: "top-middle", side: "out", to: { x: 100, y: 40 } },
  };

  it.each([
    ["leaves the other handle of a corner node", "corner", { x: 90, y: 0 }],
    ["turns the other handle of a smooth node and keeps its length", "smooth", { x: 100, y: -10 }],
    ["mirrors the other handle of a symmetric node", "symmetric", { x: 100, y: -40 }],
  ] as const)("%s", (_name, type, expected) => {
    const node = nodeAfter(curvedTop(type), command, "top-middle");
    expect(node.out).toEqual({ x: 100, y: 40 });
    expect(node.in!.x).toBeCloseTo(expected.x, 9);
    expect(node.in!.y).toBeCloseTo(expected.y, 9);
  });

  it("creates a handle on a straight side", () => {
    expect(nodeAfter(squareDocument, command, "top-middle").out).toEqual({ x: 100, y: 40 });
  });

  it.each([
    ["symmetric", { x: 100, y: 0 }],
    ["smooth", { x: 90, y: 0 }],
  ] as const)("accepts a handle put on its own %s node", (type, expected) => {
    const node = nodeAfter(
      curvedTop(type),
      { type: "move-handle", payload: { ...command.payload, to: { x: 100, y: 0 } } },
      "top-middle",
    );
    expect(node.in).toEqual(expected);
  });
});

describe("set-node-type", () => {
  const set = (doc: PatternDocument, nodeType: DocumentNode["type"]): DocumentNode =>
    nodeAfter(
      doc,
      { type: "set-node-type", payload: { pieceId, nodeId: "top-middle", nodeType } },
      "top-middle",
    );
  const bent = withNodes({ "top-middle": { in: { x: 100, y: 10 }, out: { x: 130, y: 0 }, type: "corner" } });

  it("lines up the handles of a smooth node and keeps their lengths", () => {
    const { at, in: before, out: after, type } = set(bent, "smooth");
    expect(type).toBe("smooth");
    expect(Math.hypot(before!.x - at.x, before!.y - at.y)).toBeCloseTo(10, 9);
    expect(Math.hypot(after!.x - at.x, after!.y - at.y)).toBeCloseTo(30, 9);
    expect((at.x - before!.x) * (after!.y - at.y) - (at.y - before!.y) * (after!.x - at.x)).toBeCloseTo(0, 9);
  });

  it("gives both handles of a symmetric node their mean length", () => {
    const { at, in: before, out: after } = set(bent, "symmetric");
    expect(Math.hypot(before!.x - at.x, before!.y - at.y)).toBeCloseTo(20, 9);
    expect(2 * at.x - before!.x).toBeCloseTo(after!.x, 9);
    expect(2 * at.y - before!.y).toBeCloseTo(after!.y, 9);
  });

  it("follows the second handle when the two lie on top of each other", () => {
    const folded = withNodes({
      "top-middle": { in: { x: 130, y: 0 }, out: { x: 130, y: 0 }, type: "corner" },
    });
    expect(set(folded, "smooth")).toMatchObject({ in: { x: 70, y: 0 }, out: { x: 130, y: 0 } });
  });

  it("frees the handles of a corner node without moving them", () => {
    expect(set(curvedTop("smooth"), "corner")).toEqual({
      ...nodeOf(curvedTop("smooth"), "top-middle"),
      type: "corner",
    });
  });
});

describe("insert-node", () => {
  const insert = (afterNodeId: string): EditorCommand => ({
    type: "insert-node",
    payload: { pieceId, afterNodeId, t: 0.37, newId: "new" },
  });

  it("puts a corner node on a straight side", () => {
    const next = applyCommand(squareDocument, insert("bottom-left"));
    expect(next.pieces[0]!.nodes.map((n) => n.id).slice(3)).toEqual(["bottom-left", "new", "top-left"]);
    expect(nodeOf(next, "new")).toEqual({ id: "new", at: { x: 0, y: 189 }, type: "corner" });
    expect(next.pieces[0]!.edges).toBe(square.edges);
    expect(next.pieces[0]!.notches).toBe(square.notches);
  });

  it("puts a smooth node on a curve and shortens the handles beside it", () => {
    const next = applyCommand(squareDocument, insert("top-right"));
    expect(nodeOf(next, "new").type).toBe("smooth");
    expect(nodeOf(next, "top-right").out!.x).toBeCloseTo(214.8, 9);
    expect(nodeOf(next, "bottom-right").in!.x).toBeCloseTo(225.2, 9);
  });

  it("turns a symmetric neighbour into a smooth one, because its handle got shorter", () => {
    const next = applyCommand(curvedTop("symmetric"), insert("top-middle"));
    expect(nodeOf(next, "top-middle").type).toBe("smooth");
    // The next node has no handle on that side, so it gets none.
    expect(nodeOf(next, "top-right")).toEqual(nodeOf(squareDocument, "top-right"));
  });
});

describe("remove-node", () => {
  it("removes a node no edge needs", () => {
    const next = applyCommand(squareDocument, {
      type: "remove-node",
      payload: { pieceId, nodeId: "top-middle" },
    });
    expect(next.pieces[0]!.nodes.map((n) => n.id)).toEqual([
      "top-right",
      "bottom-right",
      "bottom-left",
      "top-left",
    ]);
  });
});

describe("set-edge-allowance", () => {
  const set = (doc: PatternDocument, mm: number | null): PatternDocument =>
    applyCommand(doc, { type: "set-edge-allowance", payload: { pieceId, edgeId: "side", mm } });

  it("sets a number for one edge and clears it again", () => {
    const own = set(squareDocument, 30);
    expect(own.pieces[0]!.edges[0]).toEqual({ ...square.edges[0], seamAllowanceMm: 30 });
    expect(own.pieces[0]!.edges[1]).toBe(square.edges[1]);
    expect(set(own, null)).toEqual(squareDocument);
  });
});

describe("the link to the design", () => {
  const engineDocument: PatternDocument = {
    ...curvedTop("corner"),
    origin: { kind: "engine", engineVersion: "0.16.0", createdFrom: "hash", detached: false },
  };
  const node = { pieceId, nodeId: "top-middle" };

  it("stays when only an allowance changes", () => {
    const next = applyCommand(engineDocument, {
      type: "set-edge-allowance",
      payload: { pieceId, edgeId: "side", mm: 33 },
    });
    expect(next.origin).toBe(engineDocument.origin);
  });

  it.each<EditorCommand>([
    { type: "move-node", payload: { ...node, to: { x: 1, y: 1 } } },
    { type: "move-handle", payload: { ...node, side: "in", to: { x: 1, y: 1 } } },
    { type: "insert-node", payload: { pieceId, afterNodeId: "top-middle", t: 0.5, newId: "new" } },
    { type: "remove-node", payload: node },
    { type: "set-node-type", payload: { ...node, nodeType: "smooth" } },
  ])("is cut by $type", (command) => {
    expect(applyCommand(engineDocument, command).origin).toEqual({
      ...engineDocument.origin,
      detached: true,
    });
  });
});

describe("refused commands return the same document", () => {
  const node = { pieceId, nodeId: "top-middle" };
  const insertion = { pieceId, afterNodeId: "top-middle", t: 0.5, newId: "new" };
  it.each<[string, EditorCommand]>([
    ["an unknown piece", { type: "remove-node", payload: { pieceId: "x", nodeId: "top-middle" } }],
    ["an unknown node to move", { type: "move-node", payload: { pieceId, nodeId: "x", to: { x: 0, y: 0 } } }],
    ["an unknown node to remove", { type: "remove-node", payload: { pieceId, nodeId: "x" } }],
    ["an unknown node to insert after", { type: "insert-node", payload: { ...insertion, afterNodeId: "x" } }],
    ["the same place", { type: "move-node", payload: { ...node, to: { x: 100, y: 0 } } }],
    ["NaN", { type: "move-node", payload: { ...node, to: { x: Number.NaN, y: 0 } } }],
    ["Infinity", { type: "move-node", payload: { ...node, to: { x: 0, y: Number.POSITIVE_INFINITY } } }],
    ["a place farther than 20 m", { type: "move-node", payload: { ...node, to: { x: 20_001, y: 0 } } }],
    [
      "a handle that is not a number",
      { type: "move-handle", payload: { ...node, side: "in", to: { x: 0, y: Number.NaN } } },
    ],
    ["a used id", { type: "insert-node", payload: { ...insertion, newId: "top-left" } }],
    ["an empty id", { type: "insert-node", payload: { ...insertion, newId: "" } }],
    ["a place on the node", { type: "insert-node", payload: { ...insertion, t: 0 } }],
    ["a place that is not a number", { type: "insert-node", payload: { ...insertion, t: Number.NaN } }],
    ["removing a node an edge needs", { type: "remove-node", payload: { pieceId, nodeId: "top-left" } }],
    ["the same node type", { type: "set-node-type", payload: { ...node, nodeType: "corner" } }],
    ["a smooth node without handles", { type: "set-node-type", payload: { ...node, nodeType: "smooth" } }],
    ["an unknown edge", { type: "set-edge-allowance", payload: { pieceId, edgeId: "x", mm: 1 } }],
    ["a negative allowance", { type: "set-edge-allowance", payload: { pieceId, edgeId: "side", mm: -1 } }],
    [
      "an allowance that is not a number",
      { type: "set-edge-allowance", payload: { pieceId, edgeId: "side", mm: Number.NaN } },
    ],
    [
      "clearing an allowance that is not set",
      { type: "set-edge-allowance", payload: { pieceId, edgeId: "side", mm: null } },
    ],
  ])("%s", (_name, command) => {
    expect(applyCommand(squareDocument, command)).toBe(squareDocument);
  });

  it("a removal that would leave two nodes", () => {
    const triangle: PatternDocument = {
      ...squareDocument,
      pieces: [{ ...square, nodes: square.nodes.slice(0, 3), edges: [], notches: [] }],
    };
    expect(applyCommand(triangle, { type: "remove-node", payload: node })).toBe(triangle);
  });

  it("smooth handles that both lie on the node", () => {
    const at = { x: 100, y: 0 };
    const doc = withNodes({ "top-middle": { in: at, out: at } });
    expect(applyCommand(doc, { type: "set-node-type", payload: { ...node, nodeType: "smooth" } })).toBe(doc);
  });

  it("one node more than a document may hold", () => {
    const nodes = Array.from({ length: PATTERN_DOCUMENT_MAX_NODES }, (_, i) => ({
      ...square.nodes[0]!,
      id: `n${i}`,
    }));
    const full: PatternDocument = {
      ...squareDocument,
      pieces: [{ ...square, nodes, edges: [], notches: [] }],
    };
    expect(applyCommand(full, { type: "insert-node", payload: { ...insertion, afterNodeId: "n0" } })).toBe(
      full,
    );
  });
});
