/** Messages between the pattern editor, the import of files and their worker: one source of types for both sides (issues #550, #551). */
import type { LoneScenePiece, PatternScene } from "@tafsila/engine/viewer";
import type { ImportChoice, ImportedDrawing, MadeImport, SvgFileData } from "@tafsila/pattern-document";
import type { PatternDocument, ValidationReport } from "@tafsila/schemas";
import type { PreviewWorkerError } from "../pattern-preview/protocol";

/** The report of the drawing with the scene its rows point into. */
export interface EditorCheck {
  /** The engine's checks that need no design. */
  readonly report: ValidationReport;
  /** The pieces, to turn a row into a place. */
  readonly scene: PatternScene;
}

/** What each request sends. */
export interface EditorJobs {
  /** Draws every piece of a stored document and checks it. */
  readonly open: { readonly doc: PatternDocument };
  /** Draws one piece again; the document holds only that piece, so little is copied while a node moves. */
  readonly finish: { readonly doc: PatternDocument };
  /** Checks the whole drawing. */
  readonly check: { readonly doc: PatternDocument };
  /** Finds the pieces in an SVG file that the page parsed. */
  readonly "read-svg": { readonly data: SvgFileData };
  /** Makes a document from the chosen pieces, and draws and checks it before anyone stores it. */
  readonly "make-import": { readonly choice: ImportChoice };
}

/** What each request gets back. */
export interface EditorAnswers {
  /** The pieces ready to draw, with the report. */
  readonly open: { readonly pieces: readonly LoneScenePiece[] } & EditorCheck;
  /** The piece ready to draw. */
  readonly finish: { readonly piece: LoneScenePiece };
  /** The report. */
  readonly check: EditorCheck;
  /** The pieces, the size and what is left out. */
  readonly "read-svg": { readonly drawing: ImportedDrawing };
  /** The document and the pieces that could not be made. */
  readonly "make-import": MadeImport;
}

/** The kinds of request. */
export type EditorKind = keyof EditorJobs;

/** A request posted to the worker. */
export type EditorRequest = {
  readonly [Kind in EditorKind]: { readonly id: number; readonly kind: Kind; readonly job: EditorJobs[Kind] };
}[EditorKind];

/** An answer without its id. */
export type EditorResult<Kind extends EditorKind = EditorKind> =
  | { readonly ok: true; readonly answer: EditorAnswers[Kind] }
  | { readonly ok: false; readonly error: PreviewWorkerError };

/** The worker's answer to one request. */
export type EditorResponse = EditorResult & { readonly id: number };

/** What the client resolves with: an answer, or a mark that a newer request replaced this one before it was sent. */
export type EditorOutcome<Kind extends EditorKind> = EditorResult<Kind> | { readonly stale: true };
