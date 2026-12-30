"use client";
/** The editor's own store (Zustand): the document with its undo steps, what is chosen, and the drawing under a drag. */
import { createHistory, type EditorHistory, execute, isLocked, redo, undo } from "@tafsila/pattern-document";
import type { LoneScenePiece } from "@tafsila/engine/viewer";
import { create } from "zustand";
import { keepSelection, wholeOf } from "../model/editor-state";
import { emptySketch, isDrawTool, isShapeTool } from "../model/sketch";
import type { EditorData, EditorNotice, EditorState } from "../model/store-types";
import type { EditorTool } from "../model/types";
import { sketchActions } from "./sketch-actions";

/** The store before a document is open. */
const EMPTY: EditorData = {
  documentId: null,
  opened: null,
  history: null,
  drawings: {},
  check: null,
  selection: null,
  tool: "select",
  hidden: new Set(),
  isSnapOn: true,
  isGridOn: true,
  draft: null,
  sketch: null,
  activeLayerId: undefined,
  isAutoClose: true,
  isAngleStepOn: false,
  areGuidesOn: true,
  areGuidesLocked: false,
  hiddenLines: new Set(),
  notice: null,
};

/**
 * The state after a step of the history.
 *
 * @param state - The state before.
 * @param step - Makes the new history from the old one.
 * @returns The changed part: the drag ends and the selection keeps what still exists.
 */
function stepHistory(
  state: EditorData,
  step: (history: EditorHistory) => EditorHistory,
): Partial<EditorData> {
  if (!state.history) return {};
  const history = step(state.history);
  return { history, draft: null, selection: keepSelection(history.present, state.selection) };
}

/**
 * A set with one item added, or removed when it was there.
 *
 * @param items - The set.
 * @param item - The item.
 * @returns A new set.
 */
function toggled<T>(items: ReadonlySet<T>, item: T): ReadonlySet<T> {
  const next = new Set(items);
  if (!next.delete(item)) next.add(item);
  return next;
}

/**
 * The next notice.
 *
 * @param state - The state.
 * @param key - What is refused.
 * @returns The changed part.
 */
function refused(state: EditorData, key: EditorNotice["key"]): Partial<EditorData> {
  return { notice: { id: (state.notice?.id ?? 0) + 1, key } };
}

/**
 * The state with another tool. A node is only chosen in the node tool; its piece or line stays chosen.
 *
 * @param state - The state before.
 * @param tool - The tool.
 * @returns The changed part.
 */
function withTool({ selection }: EditorData, tool: EditorTool): Partial<EditorData> {
  return {
    tool,
    sketch: isDrawTool(tool) ? emptySketch(tool) : null,
    selection: tool !== "nodes" && selection?.nodeId ? wholeOf(selection) : selection,
  };
}

/** The store hook. */
export const useEditorStore = create<EditorState>((set, get) => ({
  ...EMPTY,
  ...sketchActions(set, get),
  open: (documentId, doc, { pieces, report, scene }) =>
    set(({ tool }) => ({
      documentId,
      opened: doc,
      history: createHistory(doc),
      drawings: Object.fromEntries(pieces.map((piece): [string, LoneScenePiece] => [piece.id, piece])),
      check: { report, scene },
      selection: null,
      hidden: new Set(),
      draft: null,
      sketch: isDrawTool(tool) ? emptySketch(tool) : null,
      activeLayerId: undefined,
    })),
  reset: () => set(EMPTY),
  run: (command) =>
    set((state) => {
      if (state.history && isLocked(state.history.present, command))
        return { draft: null, ...refused(state, "locked") };
      return stepHistory(state, (history) => execute(history, command));
    }),
  undo: () => {
    const { sketch, stepBack } = get();
    if (sketch && sketch.points.length > 0) stepBack();
    else set((state) => stepHistory(state, undo));
  },
  redo: () => set((state) => stepHistory(state, redo)),
  select: (selection) => set({ selection }),
  setTool: (tool) => {
    const { sketch, finishSketch } = get();
    // A line with two points is work done, so it stays; one point or half a rectangle is not.
    if (sketch && sketch.points.length > 1 && !isShapeTool(sketch.tool)) finishSketch("open");
    set((state) => withTool(state, tool));
  },
  toggleHidden: (pieceId) =>
    set(({ hidden, selection }) => {
      const next = toggled(hidden, pieceId);
      return { hidden: next, selection: next.has(selection?.pieceId ?? "") ? null : selection };
    }),
  toggleLine: (line) => set(({ hiddenLines }) => ({ hiddenLines: toggled(hiddenLines, line) })),
  toggle: (key) => set((state) => ({ [key]: !state[key] })),
  setActiveLayer: (activeLayerId) => set({ activeLayerId }),
  refuse: (key) => set((state) => refused(state, key)),
  setDraft: (draft) => set({ draft }),
  setDrawing: (piece) => set(({ drawings }) => ({ drawings: { ...drawings, [piece.id]: piece } })),
  setCheck: (check) => set({ check }),
}));
