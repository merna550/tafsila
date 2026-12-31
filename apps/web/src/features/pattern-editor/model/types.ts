/** Small shapes shared by the parts of the pattern editor. */
import type { PointerEvent } from "react";
import type { MenuButtonItem } from "@tafsila/ui";

/** A chosen piece, and maybe one node or one edge of it. */
export interface PieceSelection {
  /** The piece. */
  readonly pieceId: string;
  /** A node of the piece. */
  readonly nodeId?: string;
  /** An edge of the piece. */
  readonly edgeId?: string;
  readonly lineId?: undefined;
  readonly guideId?: undefined;
}

/** A chosen internal or construction line, and maybe one node of it. */
export interface LineSelection {
  /** The line. */
  readonly lineId: string;
  /** A node of the line. */
  readonly nodeId?: string;
  readonly pieceId?: undefined;
  readonly edgeId?: undefined;
  readonly guideId?: undefined;
}

/** A chosen guide. */
export interface GuideSelection {
  /** The guide. */
  readonly guideId: string;
  readonly pieceId?: undefined;
  readonly nodeId?: undefined;
  readonly edgeId?: undefined;
  readonly lineId?: undefined;
}

/** What is chosen. */
export type Selection = PieceSelection | LineSelection | GuideSelection;

/** The tools that draw something new (FR-EDIT-06). */
export type DrawTool = "polygon" | "rectangle" | "circle" | "curve" | "line";

/** The tools that are built: choose and move, edit nodes, turn a piece, or draw. */
export type EditorTool = "select" | "nodes" | "rotate" | DrawTool;

/** Lines of every piece that can be left out of the view. */
export type HideableLine = "cut" | "stitch";

/** What the menus can ask of the canvas. */
export interface CanvasHandle {
  /** Zooms in one step. */
  zoomIn(): void;
  /** Zooms out one step. */
  zoomOut(): void;
  /** Shows every piece. */
  fitAll(): void;
  /** Shows some pieces, for example the chosen one. */
  fitPieces(ids: readonly string[]): void;
}

/** The colour themes of the editor. */
export type EditorTheme = "dark" | "light";

/** The steps that can be taken back and made again. */
export interface HistoryControls {
  /** Whether there is a step to take back. */
  readonly canUndo: boolean;
  /** Whether there is a step to make again. */
  readonly canRedo: boolean;
  /** Takes the last step back. */
  readonly undo: () => void;
  /** Makes it again. */
  readonly redo: () => void;
}

/** One menu of the bar. */
export interface EditorMenu {
  /** Message key under `patternEditor.menu`. */
  readonly key: "file" | "edit" | "view" | "pattern" | "measurements" | "help";
  /** Its entries. */
  readonly items: readonly MenuButtonItem[];
}

/** The handlers of one ruler. */
export interface RulerHandlers {
  /** Starts the guide. */
  readonly onPointerDown: (e: PointerEvent<Element>) => void;
  /** Moves it. */
  readonly onPointerMove: (e: PointerEvent<Element>) => void;
  /** Leaves it where it is; back on the ruler it is dropped. */
  readonly onPointerUp: (e: PointerEvent<Element>) => void;
  /** Drops it. */
  readonly onPointerCancel: () => void;
}
