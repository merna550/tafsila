"use client";
/** The editor's own store (Zustand): the document with its undo steps, what is chosen, and the drawing under a drag. */
import {
  createHistory,
  type EditorCommand,
  type EditorHistory,
  execute,
  redo,
  type Snap,
  undo,
} from "@tafsila/pattern-document";
import type { LoneScenePiece } from "@tafsila/engine/viewer";
import type { DocumentPiece, PatternDocument } from "@tafsila/schemas";
import { create } from "zustand";
import type { EditorAnswers, EditorCheck } from "@/shared/pattern-editor";
import { keepSelection } from "../model/editor-state";
import type { EditorTool, Selection } from "../model/types";

/** What is shown while a node or a piece is dragged; the document changes once, when it is let go. */
export interface EditorDraft {
  /** The piece as it is now under the pointer. */
  readonly piece: DocumentPiece;
  /** What the moved node snapped to, if anything. */
  readonly snap: Snap | null;
}

/** The data of the store. */
interface EditorData {
  /** Id of the stored document, or null before it is open. */
  readonly documentId: string | null;
  /** The document as it was opened; another one after a restore. */
  readonly opened: PatternDocument | null;
  /** The document with its undo and redo steps. */
  readonly history: EditorHistory | null;
  /** The finished drawing of each piece by id; it follows an edit a moment later. */
  readonly drawings: Readonly<Record<string, LoneScenePiece>>;
  /** The latest report. */
  readonly check: EditorCheck | null;
  /** What is chosen. */
  readonly selection: Selection | null;
  /** The tool in use. */
  readonly tool: EditorTool;
  /** Pieces that are not shown. */
  readonly hidden: ReadonlySet<string>;
  /** Whether a dragged node snaps. */
  readonly isSnapOn: boolean;
  /** Whether the grid is shown, and snapped to. */
  readonly isGridOn: boolean;
  /** The drag in progress. */
  readonly draft: EditorDraft | null;
}

/** The store. */
export interface EditorState extends EditorData {
  /** Starts with a document, or goes on with another state of it. The tool, the grid and snapping stay as they are. */
  readonly open: (documentId: string, doc: PatternDocument, answer: EditorAnswers["open"]) => void;
  /** Forgets everything, when the screen closes. */
  readonly reset: () => void;
  /** Applies one edit and records it. */
  readonly run: (command: EditorCommand) => void;
  /** Goes back one edit. */
  readonly undo: () => void;
  /** Repeats an edit that was undone. */
  readonly redo: () => void;
  /** Chooses something, or nothing. */
  readonly select: (selection: Selection | null) => void;
  /** Changes the tool. */
  readonly setTool: (tool: EditorTool) => void;
  /** Shows or hides a piece; a hidden piece is no longer chosen. */
  readonly toggleHidden: (pieceId: string) => void;
  /** Switches snapping. */
  readonly toggleSnap: () => void;
  /** Switches the grid. */
  readonly toggleGrid: () => void;
  /** Shows a drag, or ends it. */
  readonly setDraft: (draft: EditorDraft | null) => void;
  /** Takes the finished drawing of a piece. */
  readonly setDrawing: (piece: LoneScenePiece) => void;
  /** Takes a report. */
  readonly setCheck: (check: EditorCheck) => void;
}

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

/** The store hook. */
export const useEditorStore = create<EditorState>((set) => ({
  ...EMPTY,
  open: (documentId, doc, { pieces, report, scene }) =>
    set({
      documentId,
      opened: doc,
      history: createHistory(doc),
      drawings: Object.fromEntries(pieces.map((piece) => [piece.id, piece])),
      check: { report, scene },
      selection: null,
      hidden: new Set(),
      draft: null,
    }),
  reset: () => set(EMPTY),
  run: (command) => set((state) => stepHistory(state, (history) => execute(history, command))),
  undo: () => set((state) => stepHistory(state, undo)),
  redo: () => set((state) => stepHistory(state, redo)),
  select: (selection) => set({ selection }),
  setTool: (tool) =>
    set(({ selection }) => ({
      tool,
      // A node is only chosen in the node tool; its piece stays chosen.
      selection: tool === "select" && selection?.nodeId ? { pieceId: selection.pieceId } : selection,
    })),
  toggleHidden: (pieceId) =>
    set(({ hidden, selection }) => {
      const next = new Set(hidden);
      if (!next.delete(pieceId)) next.add(pieceId);
      return { hidden: next, selection: next.has(selection?.pieceId ?? "") ? null : selection };
    }),
  toggleSnap: () => set(({ isSnapOn }) => ({ isSnapOn: !isSnapOn })),
  toggleGrid: () => set(({ isGridOn }) => ({ isGridOn: !isGridOn })),
  setDraft: (draft) => set({ draft }),
  setDrawing: (piece) => set(({ drawings }) => ({ drawings: { ...drawings, [piece.id]: piece } })),
  setCheck: (check) => set({ check }),
}));
