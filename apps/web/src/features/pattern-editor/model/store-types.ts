/** The shape of the editor's store: its data and what changes it. */
import type { EditorCommand, EditorHistory, PathShape, Snap } from "@tafsila/pattern-document";
import type { LoneScenePiece } from "@tafsila/engine/viewer";
import type { PatternDocument } from "@tafsila/schemas";
import type { EditorAnswers, EditorCheck } from "@/shared/pattern-editor";
import type { Sketch, SketchHover, SketchPoint } from "./sketch";
import type { EditorTool, HideableLine, Selection } from "./types";

/** What is shown while something is dragged; the document changes once, when it is let go. */
export interface EditorDraft {
  /** The document as it is now under the pointer; what is not dragged is shared with the real one. */
  readonly doc: PatternDocument;
  /** What the moved node snapped to, if anything. */
  readonly snap: Snap | null;
}

/** Why something was refused; the page says it once per `id`. */
export interface EditorNotice {
  /** Goes up with each one. */
  readonly id: number;
  /** Message key under `patternEditor.notices`. */
  readonly key: "locked" | "layerClosed" | "tooSmall";
}

/** The data of the store. */
export interface EditorData {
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
  /** What is being drawn; null unless a drawing tool is on. */
  readonly sketch: Sketch | null;
  /** The layer new things go on, when it has their kind. */
  readonly activeLayerId: string | undefined;
  /** Whether Enter closes a polygon into a piece. */
  readonly isAutoClose: boolean;
  /** Whether a drawn line keeps to steps of 15 degrees. */
  readonly isAngleStepOn: boolean;
  /** Whether guides are shown, and snapped to. */
  readonly areGuidesOn: boolean;
  /** Whether guides stay where they are. */
  readonly areGuidesLocked: boolean;
  /** Lines of every piece that are not shown. */
  readonly hiddenLines: ReadonlySet<HideableLine>;
  /** The newest refusal. */
  readonly notice: EditorNotice | null;
}

/** The switches of the view and of drawing. */
export type EditorSwitch =
  "isSnapOn" | "isGridOn" | "isAutoClose" | "isAngleStepOn" | "areGuidesOn" | "areGuidesLocked";

/** What the drawing tools call. */
export interface SketchActions {
  /** Shows where the next point would be, or nothing. */
  readonly setHover: (hover: SketchHover | null) => void;
  /** Sets the next point; the second point of a rectangle or circle finishes it. */
  readonly addPoint: (point: SketchPoint) => void;
  /** Takes the last point back. */
  readonly stepBack: () => void;
  /** Makes the piece or line; without a shape the tool and its switch decide. */
  readonly finishSketch: (shape?: PathShape) => void;
}

/** The store. */
export interface EditorState extends EditorData, SketchActions {
  /** Starts with a document, or goes on with another state of it. The tool, the grid and snapping stay as they are. */
  readonly open: (documentId: string, doc: PatternDocument, answer: EditorAnswers["open"]) => void;
  /** Forgets everything, when the screen closes. */
  readonly reset: () => void;
  /** Applies one edit and records it; an edit of a locked layer is refused with a notice. */
  readonly run: (command: EditorCommand) => void;
  /** Goes back one edit, or one point while something is drawn. */
  readonly undo: () => void;
  /** Repeats an edit that was undone. */
  readonly redo: () => void;
  /** Chooses something, or nothing. */
  readonly select: (selection: Selection | null) => void;
  /** Changes the tool. */
  readonly setTool: (tool: EditorTool) => void;
  /** Shows or hides a piece; a hidden piece is no longer chosen. */
  readonly toggleHidden: (pieceId: string) => void;
  /** Shows or hides one kind of line of every piece. */
  readonly toggleLine: (line: HideableLine) => void;
  /** Turns a switch on or off. */
  readonly toggle: (key: EditorSwitch) => void;
  /** Chooses the layer to draw on. */
  readonly setActiveLayer: (layerId: string) => void;
  /** Says why something is refused. */
  readonly refuse: (key: EditorNotice["key"]) => void;
  /** Shows a drag, or ends it. */
  readonly setDraft: (draft: EditorDraft | null) => void;
  /** Takes the finished drawing of a piece. */
  readonly setDrawing: (piece: LoneScenePiece) => void;
  /** Takes a report. */
  readonly setCheck: (check: EditorCheck) => void;
}
