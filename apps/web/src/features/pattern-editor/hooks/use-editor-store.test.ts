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

beforeEach(() => store().open("d1", squareDocument, answer));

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
    store().setDraft({ piece: squareDocument.pieces[0]!, snap: null });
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
