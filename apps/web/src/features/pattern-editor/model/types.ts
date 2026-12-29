/** Small shapes shared by the parts of the pattern editor. */
import type { MenuButtonItem } from "@tafsila/ui";

/** What is chosen: a piece, and maybe one node or one edge of it. */
export interface Selection {
  /** The piece. */
  readonly pieceId: string;
  /** A node of the piece. */
  readonly nodeId?: string;
  /** An edge of the piece. */
  readonly edgeId?: string;
}

/** The two tools of this phase: choose and move pieces, or edit nodes. */
export type EditorTool = "select" | "nodes";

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
