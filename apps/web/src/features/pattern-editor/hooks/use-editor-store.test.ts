import type { LoneScenePiece } from "@tafsila/engine/viewer";
import { squareDocument } from "@tafsila/test-fixtures";
import { beforeEach, describe, expect, it } from "vitest";
import type { EditorAnswers } from "@/shared/pattern-editor";
import { useEditorStore } from "./use-editor-store";

const pieceId = "square";
const answer = {
  pieces: [{ id: pieceId } as LoneScenePiece],
  report: { status: "pass", checks: [] },
  scene: { widthMm: 1, heightMm: 1, pieces: [] },
} as EditorAnswers["open"];
const store = useEditorStore.getState;

beforeEach(() => {
  store().reset();
  store().open("d1", squareDocument, answer);
});

describe("useEditorStore", () => {
  it("undoes an insertion and drops the node that was chosen", () => {
    const { run, select, undo, redo } = store();
    run({ type: "insert-node", payload: { pieceId, afterNodeId: "bottom-left", t: 0.5, newId: "n9" } });
    select({ pieceId, nodeId: "n9" });
    undo();
    expect(store().history!.present).toBe(squareDocument);
    expect(store().selection).toEqual({ pieceId });
    redo();
    expect(store().history!.present.pieces[0]!.nodes.some((n) => n.id === "n9")).toBe(true);
  });

  it("ends a drag when an edit is recorded", () => {
    store().setDraft({ doc: squareDocument, snap: null });
    store().run({ type: "move-piece", payload: { pieceId, to: { x: 5, y: 0 } } });
    expect(store().draft).toBeNull();
    expect(store().history!.past).toHaveLength(1);
  });

  it("lets go of a node with the select tool and of a piece that is hidden", () => {
    store().select({ pieceId, nodeId: "top-right" });
    store().setTool("select");
    expect(store().selection).toEqual({ pieceId });
    store().toggleHidden(pieceId);
    expect(store().selection).toBeNull();
    expect(store().hidden.has(pieceId)).toBe(true);
    store().toggleHidden(pieceId);
    expect(store().hidden.size).toBe(0);
  });

  it("goes on with a restored state: no steps to undo, the same tool", () => {
    store().setTool("nodes");
    store().run({ type: "move-piece", payload: { pieceId, to: { x: 5, y: 0 } } });
    const restored = { ...squareDocument };
    store().open("d1", restored, answer);
    expect(store()).toMatchObject({ tool: "nodes", history: { past: [], future: [] } });
    expect(store().opened).toBe(restored);
  });

  it("forgets everything on reset", () => {
    store().reset();
    expect(store()).toMatchObject({ documentId: null, history: null, selection: null });
  });
});

describe("drawing", () => {
  const draw = (...places: (readonly [number, number])[]): void => {
    for (const [x, y] of places) store().addPoint({ at: { x, y } });
  };

  it("records a drawn piece as one edit, chooses it and keeps the tool", () => {
    store().setTool("polygon");
    draw([500, 0], [600, 0], [600, 100]);
    expect(store().history!.past).toHaveLength(0);
    store().finishSketch();
    const { history, selection, tool, sketch } = store();
    expect(history!.present.pieces).toHaveLength(2);
    expect(history!.past).toHaveLength(1);
    expect(selection).toEqual({ pieceId: history!.present.pieces[1]!.id });
    expect([tool, sketch?.points]).toEqual(["polygon", []]);
    store().undo();
    expect(store().history!.present).toBe(squareDocument);
    expect(store().selection).toBeNull();
  });

  it("takes back a point before an edit, and skips the same place twice", () => {
    store().setTool("line");
    draw([500, 0], [500, 0], [600, 0]);
    store().undo();
    expect(store().sketch!.points).toHaveLength(1);
  });

  it("finishes a rectangle at its second corner and drops one without a size", () => {
    store().setTool("rectangle");
    draw([500, 0], [500, 40]);
    expect(store().notice!.key).toBe("tooSmall");
    expect(store().sketch!.points).toHaveLength(1);
    draw([600, 40]);
    expect(store().history!.present.pieces).toHaveLength(2);
  });

  it("keeps an unfinished line when the tool changes, and drops a single point", () => {
    store().setTool("line");
    draw([500, 0], [600, 0]);
    store().setTool("select");
    expect(store().history!.present.lines).toHaveLength(1);
    expect(store().sketch).toBeNull();
    store().setTool("line");
    draw([500, 0]);
    store().setTool("select");
    expect(store().history!.present.lines).toHaveLength(1);
  });

  it("refuses an edit and a first point on a locked layer, and says so once each", () => {
    const { layerId } = squareDocument.pieces[0]!;
    store().run({ type: "update-layer", payload: { layerId, changes: { locked: true } } });
    const { history } = store();
    store().run({ type: "move-piece", payload: { pieceId, to: { x: 5, y: 0 } } });
    expect(store().history).toBe(history);
    const { id, key } = store().notice!;
    expect(key).toBe("locked");
    store().setTool("polygon");
    draw([500, 0]);
    expect(store().sketch!.points).toHaveLength(0);
    expect(store().notice).toEqual({ id: id + 1, key: "layerClosed" });
  });
});
