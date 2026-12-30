/** Commands on whole pieces, open lines, guides and layers (issue #552). */
import type { DocumentLine, DocumentPiece, PatternDocument, Point } from "@tafsila/schemas";
import { patternDocumentSchema } from "@tafsila/schemas";
import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { toPatternResult } from "./adapter";
import { applyCommand, type EditorCommand } from "./commands";
import { isLocked } from "./layers";
import { pieceToCanvas } from "./placement";

const [square] = squareDocument.pieces as [DocumentPiece];
const pieceId = square.id;
const origin = { kind: "engine", engineVersion: "1", createdFrom: "x", detached: false } as const;

// An open line from (0, 0) over (100, 0) to (100, 50).
const line = (id: string, owner?: string): DocumentLine => ({
  id,
  layerId: "construction",
  ...(owner ? { pieceId: owner } : {}),
  nodes: [
    { id: "a", at: { x: 0, y: 0 }, type: "corner" },
    { id: "b", at: { x: 100, y: 0 }, type: "corner" },
    { id: "c", at: { x: 100, y: 50 }, type: "corner" },
  ],
});
const doc: PatternDocument = {
  ...squareDocument,
  origin,
  lines: [line("internal", pieceId), line("free")],
  guides: [{ id: "g", axis: "x", atMm: 200 }],
};
const other: DocumentPiece = {
  ...square,
  id: "other",
  notches: [
    { ...square.notches[0]!, pairsWith: { pieceId, edgeId: "top" } },
    { ...square.notches[1]!, pairsWith: { pieceId: "other", edgeId: "top" } },
  ],
};

// Runs commands one after the other.
const run = (start: PatternDocument, ...commands: EditorCommand[]): PatternDocument =>
  commands.reduce(applyCommand, start);
// Whether the link to the design was cut.
const isDetached = (after: PatternDocument): boolean =>
  after.origin.kind === "engine" && after.origin.detached;

describe("whole pieces", () => {
  it("adds a piece and cuts the link to the design", () => {
    const next = run(doc, { type: "add-piece", payload: { piece: { ...square, id: "new" } } });
    expect(next.pieces.map((p) => p.id)).toEqual([pieceId, "new"]);
    expect(isDetached(next)).toBe(true);
  });

  it.each([
    ["a used id", square],
    ["an unknown layer", { ...square, id: "new", layerId: "gone" }],
    ["a layer of lines", { ...square, id: "new", layerId: "construction" }],
    ["a broken edge", { ...square, id: "new", edges: [{ id: "e", fromNode: "gone", toNode: "gone" }] }],
  ])("refuses a piece with %s", (_name, piece) => {
    expect(run(doc, { type: "add-piece", payload: { piece } })).toBe(doc);
  });

  it("removes a piece with its internal lines and the partners of notches, and stays valid", () => {
    const two = { ...doc, pieces: [square, other] };
    const next = run(two, { type: "remove-piece", payload: { pieceId } });
    expect(next.pieces.map((p) => p.id)).toEqual(["other"]);
    expect(next.pieces[0]!.notches).toEqual([square.notches[0], other.notches[1]]);
    expect(next.lines.map((l) => l.id)).toEqual(["free"]);
    expect(isDetached(next)).toBe(true);
    expect(patternDocumentSchema.safeParse(next).success).toBe(true);
  });

  it("shares pieces that did not pair with the removed one", () => {
    const two = { ...doc, pieces: [square, { ...square, id: "alone" }] };
    const next = run(two, { type: "remove-piece", payload: { pieceId } });
    expect(next.pieces[0]).toBe(two.pieces[1]);
  });

  it("turns a piece around its middle and keeps the design", () => {
    const start = run(doc, { type: "move-piece", payload: { pieceId, to: { x: 40, y: -10 } } });
    // The curve bulges 30 mm to the right, so the box is 230 x 300 mm.
    const middle: Point = { x: 115, y: 150 };
    const before = pieceToCanvas(start.pieces[0]!.placement, middle);
    const turned = run(start, { type: "rotate-piece", payload: { pieceId, toDeg: -270 } });
    const { placement } = turned.pieces[0]!;
    expect(placement.rotationDeg).toBe(90);
    expect(pieceToCanvas(placement, middle).x).toBeCloseTo(before.x, 6);
    expect(pieceToCanvas(placement, middle).y).toBeCloseTo(before.y, 6);
    expect(turned.pieces[0]!.nodes).toBe(square.nodes);
    expect(isDetached(turned)).toBe(false);
    expect(run(turned, { type: "rotate-piece", payload: { pieceId, toDeg: 450 } })).toBe(turned);
    expect(run(turned, { type: "rotate-piece", payload: { pieceId, toDeg: Number.NaN } })).toBe(turned);
  });

  it("renames a piece so that the printed label says it too", () => {
    const text = square.name;
    const label = { id: "l", kind: "name" as const, text, at: { x: 100, y: 150 }, rotationDeg: 0 };
    const size = { ...label, id: "s", kind: "size" as const, text: { ar: "م", en: "M" } };
    const labelled = { ...doc, pieces: [{ ...square, labels: [label, size] }] };
    const name = { ar: "أمام", en: "Front" };
    const next = run(labelled, { type: "set-piece-info", payload: { pieceId, name, quantity: 2 } });
    expect(next.pieces[0]).toMatchObject({ name, cut: { ...square.cut, quantity: 2 } });
    expect(isDetached(next)).toBe(true);
    const printed = toPatternResult(next).pieces[0]!.labels;
    expect(printed.find((l) => l.kind === "name")!.text).toEqual(name);
    expect(printed.find((l) => l.kind === "size")!.text).toEqual(size.text);
  });

  it.each([
    { name: { ar: "", en: "Front" } },
    { quantity: 0 },
    { quantity: 1.5 },
    { quantity: Number.NaN },
    { name: { ...square.name }, quantity: square.cut.quantity },
  ])("refuses the name and count %j", (info) => {
    expect(run(doc, { type: "set-piece-info", payload: { pieceId, ...info } })).toBe(doc);
  });
});

describe("open lines", () => {
  const target = { lineId: "free" };
  const nodesOf = (after: PatternDocument, id = "free") => after.lines.find((l) => l.id === id)!.nodes;

  it("are added, moved and removed without cutting the link to the design", () => {
    const next = run(
      { ...doc, lines: [] },
      { type: "add-line", payload: { line: line("new") } },
      { type: "move-line", payload: { lineId: "new", by: { x: 5, y: -5 } } },
      { type: "move-node", payload: { lineId: "new", nodeId: "b", to: { x: 90, y: 10 } } },
    );
    expect(nodesOf(next, "new").map((n) => n.at)).toEqual([
      { x: 5, y: -5 },
      { x: 90, y: 10 },
      { x: 105, y: 45 },
    ]);
    expect(next.origin).toBe(origin);
    expect(run(next, { type: "remove-line", payload: { lineId: "new" } }).lines).toEqual([]);
  });

  it("are edited like an outline: handles, node types, new nodes", () => {
    const next = run(
      doc,
      { type: "move-handle", payload: { ...target, nodeId: "b", side: "in", to: { x: 90, y: 0 } } },
      { type: "move-handle", payload: { ...target, nodeId: "b", side: "out", to: { x: 100, y: 10 } } },
      { type: "set-node-type", payload: { ...target, nodeId: "b", nodeType: "symmetric" } },
      { type: "insert-node", payload: { ...target, afterNodeId: "a", t: 0.5, newId: "new" } },
    );
    expect(nodesOf(next).map((n) => n.id)).toEqual(["a", "new", "b", "c"]);
    expect(nodesOf(next)[2]!.type).toBe("smooth");
    expect(next.origin).toBe(origin);
  });

  it("have no side after the last node and keep at least two nodes", () => {
    const afterEnd = { ...target, afterNodeId: "c", t: 0.5, newId: "new" };
    expect(run(doc, { type: "insert-node", payload: afterEnd })).toBe(doc);
    const two = run(doc, { type: "remove-node", payload: { ...target, nodeId: "c" } });
    expect(nodesOf(two).map((n) => n.id)).toEqual(["a", "b"]);
    expect(run(two, { type: "remove-node", payload: { ...target, nodeId: "a" } })).toBe(two);
  });

  it("may lie anywhere on the canvas, but internal ones only within 20 m", () => {
    const by = { x: 50_000, y: 0 };
    expect(nodesOf(run(doc, { type: "move-line", payload: { ...target, by } }))[0]!.at.x).toBe(50_000);
    expect(run(doc, { type: "move-line", payload: { lineId: "internal", by } })).toBe(doc);
  });

  it.each<[string, EditorCommand]>([
    ["a used id", { type: "add-line", payload: { line: line("free") } }],
    ["an unknown piece", { type: "add-line", payload: { line: line("new", "gone") } }],
    ["a layer of pieces", { type: "add-line", payload: { line: { ...line("new"), layerId: "pieces" } } }],
    [
      "one node",
      { type: "add-line", payload: { line: { ...line("new"), nodes: line("x").nodes.slice(0, 1) } } },
    ],
    ["no move", { type: "move-line", payload: { ...target, by: { x: 0, y: 0 } } }],
    [
      "a move that is not a number",
      { type: "move-line", payload: { ...target, by: { x: Number.NaN, y: 0 } } },
    ],
    ["an unknown line", { type: "remove-line", payload: { lineId: "gone" } }],
    ["an unknown line to move", { type: "move-line", payload: { lineId: "gone", by: { x: 1, y: 0 } } }],
  ])("refuse %s", (_name, command) => {
    expect(run(doc, command)).toBe(doc);
  });
});

describe("guides", () => {
  it("are added, moved and removed without cutting the link to the design", () => {
    const guide = { id: "h", axis: "y" as const, atMm: 10 };
    const added = run(doc, { type: "add-guide", payload: { guide } });
    const moved = run(added, { type: "move-guide", payload: { guideId: "h", atMm: 25 } });
    expect(moved.guides).toEqual([doc.guides[0], { ...guide, atMm: 25 }]);
    expect(moved.origin).toBe(origin);
    expect(run(moved, { type: "remove-guide", payload: { guideId: "h" } }).guides).toEqual(doc.guides);
  });

  it.each<[string, EditorCommand]>([
    ["a used id", { type: "add-guide", payload: { guide: doc.guides[0]! } }],
    ["a far place", { type: "add-guide", payload: { guide: { id: "h", axis: "x", atMm: 20_001 } } }],
    ["the same place", { type: "move-guide", payload: { guideId: "g", atMm: 200 } }],
    ["a place that is not a number", { type: "move-guide", payload: { guideId: "g", atMm: Number.NaN } }],
    ["an unknown guide", { type: "remove-guide", payload: { guideId: "gone" } }],
  ])("refuse %s", (_name, command) => {
    expect(run(doc, command)).toBe(doc);
  });
});

describe("layers", () => {
  const layer = { id: "lining", name: "Lining", visible: true, locked: false, kind: "pieces" as const };
  const withLining = run(doc, { type: "add-layer", payload: { layer } });

  it("are added, renamed and hidden, and take a piece", () => {
    const next = run(
      withLining,
      { type: "update-layer", payload: { layerId: "lining", changes: { name: "بطانة", visible: false } } },
      { type: "set-layer", payload: { pieceId, layerId: "lining" } },
    );
    expect(next.layers.at(-1)).toEqual({ ...layer, name: "بطانة", visible: false });
    expect(next.pieces[0]!.layerId).toBe("lining");
    expect(next.origin).toBe(origin);
  });

  it("give what lies on them to another layer of the same kind when they are removed", () => {
    const next = run(
      withLining,
      { type: "remove-layer", payload: { layerId: "pieces" } },
      { type: "add-layer", payload: { layer: { ...layer, id: "help", kind: "construction" } } },
      { type: "set-layer", payload: { lineId: "free", layerId: "help" } },
      { type: "remove-layer", payload: { layerId: "construction" } },
    );
    expect(next.layers.map((l) => l.id)).toEqual(["lining", "help"]);
    expect(next.pieces[0]!.layerId).toBe("lining");
    expect(next.lines.map((l) => l.layerId)).toEqual(["help", "help"]);
  });

  it.each<[string, EditorCommand]>([
    ["a used id", { type: "add-layer", payload: { layer: doc.layers[0]! } }],
    ["an empty name", { type: "update-layer", payload: { layerId: "pieces", changes: { name: "" } } }],
    ["no change", { type: "update-layer", payload: { layerId: "pieces", changes: { visible: true } } }],
    ["an unknown layer", { type: "update-layer", payload: { layerId: "gone", changes: { visible: false } } }],
    ["removing the last one of a kind", { type: "remove-layer", payload: { layerId: "pieces" } }],
    ["removing an unknown one", { type: "remove-layer", payload: { layerId: "gone" } }],
    ["a piece on a layer of lines", { type: "set-layer", payload: { pieceId, layerId: "construction" } }],
    ["a line on a layer of pieces", { type: "set-layer", payload: { lineId: "free", layerId: "pieces" } }],
    ["the layer it is on", { type: "set-layer", payload: { pieceId, layerId: "pieces" } }],
  ])("refuse %s", (_name, command) => {
    expect(run(doc, command)).toBe(doc);
  });
});

describe("a locked layer", () => {
  const lock = (layerId: string, locked = true): EditorCommand => ({
    type: "update-layer",
    payload: { layerId, changes: { locked } },
  });
  const layer = { id: "more", name: "More", visible: true, locked: false, kind: "pieces" as const };
  const node = { pieceId, nodeId: "top-middle" };
  const lineNode = { lineId: "free", nodeId: "b" };
  const to = { x: 10, y: 10 };
  const start = run(doc, { type: "add-layer", payload: { layer } });

  it.each<[string, EditorCommand]>([
    ["pieces", { type: "add-piece", payload: { piece: { ...square, id: "new" } } }],
    ["pieces", { type: "remove-piece", payload: { pieceId } }],
    ["pieces", { type: "move-piece", payload: { pieceId, to } }],
    ["pieces", { type: "rotate-piece", payload: { pieceId, toDeg: 10 } }],
    ["pieces", { type: "set-piece-info", payload: { pieceId, quantity: 7 } }],
    ["pieces", { type: "set-edge-allowance", payload: { pieceId, edgeId: "side", mm: 33 } }],
    ["pieces", { type: "move-node", payload: { ...node, to } }],
    ["pieces", { type: "move-handle", payload: { ...node, side: "in", to } }],
    ["pieces", { type: "insert-node", payload: { pieceId, afterNodeId: "top-middle", t: 0.5, newId: "x" } }],
    ["pieces", { type: "remove-node", payload: node }],
    ["pieces", { type: "remove-layer", payload: { layerId: "pieces" } }],
    ["pieces", { type: "set-layer", payload: { pieceId, layerId: "more" } }],
    ["more", { type: "set-layer", payload: { pieceId, layerId: "more" } }],
    ["construction", { type: "remove-piece", payload: { pieceId } }],
    ["construction", { type: "add-line", payload: { line: line("new") } }],
    ["construction", { type: "remove-line", payload: { lineId: "free" } }],
    ["construction", { type: "move-line", payload: { lineId: "free", by: to } }],
    ["construction", { type: "move-node", payload: { ...lineNode, to } }],
    ["construction", { type: "remove-node", payload: lineNode }],
  ])("%s refuses %j", (layerId, command) => {
    expect(isLocked(start, command)).toBe(false);
    expect(run(start, command)).not.toBe(start);
    const locked = run(start, lock(layerId));
    expect(isLocked(locked, command)).toBe(true);
    expect(run(locked, command)).toBe(locked);
    expect(run(locked, lock(layerId, false), command)).not.toEqual(start);
  });

  it("does not stop work on other layers", () => {
    const locked = run(start, lock("construction"));
    expect(run(locked, { type: "move-node", payload: { ...node, to } })).not.toBe(locked);
    expect(run(locked, { type: "add-guide", payload: { guide: { id: "h", axis: "y", atMm: 1 } } })).not.toBe(
      locked,
    );
  });

  it("does not take what lay on a removed layer", () => {
    const locked = run(start, lock("more"));
    expect(run(locked, { type: "remove-layer", payload: { layerId: "pieces" } })).toBe(locked);
  });
});
