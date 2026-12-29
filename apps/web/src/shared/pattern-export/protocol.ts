/** Messages between the page and the export worker: one source of types for both sides (issue #289, ADR-289). */
import type { PdfMeta } from "@tafsila/export";
import type { PatternDocument, ValidationCheck } from "@tafsila/schemas";
import type { PreviewInput, PreviewWorkerError } from "../pattern-preview/protocol";

/** The files the export worker can make (`"a0"` added by issue #290). */
export type ExportKind = "a4" | "a0" | "svg";

/** What the printed file says about the version. */
export type ExportMeta = PdfMeta;

/** The stored inputs of a saved version: the pattern is drafted again. */
export interface VersionContent {
  /** The stored inputs. */
  readonly input: PreviewInput;
}

/** A drawing from the pattern editor (issue #550). */
export interface DocumentContent {
  /** The document. */
  readonly document: PatternDocument;
  /** True once the person has read the problems and wants the file anyway. */
  readonly acceptProblems?: boolean;
}

/** What the file is made from. */
export type ExportContent = VersionContent | DocumentContent;

/** What to make; the client adds the id. */
export type ExportJob = ExportContent & {
  /** Which file to make. */
  readonly kind: ExportKind;
  /** Title, version and engine data printed on the file. */
  readonly meta: ExportMeta;
};

/** A request posted to the export worker; every answer carries its increasing id back, so late ones can be told apart. */
export type ExportRequest = ExportJob & { readonly id: number };

/** Error code of a drawing with problems the person has to accept first. */
export const DOCUMENT_PROBLEMS_CODE = "DOCUMENT_HAS_PROBLEMS";

/** Why a file was not made. */
export interface ExportWorkerError extends PreviewWorkerError {
  /** The pieces whose cut line is broken, or the problems to confirm. */
  readonly details?: readonly ValidationCheck["message"][];
}

/** Progress of a running build: `done` of `total` pages. */
export interface ExportProgress {
  /** Pages finished. */
  readonly done: number;
  /** Pages in the file. */
  readonly total: number;
}

/** A progress message. */
export interface ExportProgressMessage {
  /** Id of the request it belongs to. */
  readonly id: number;
  /** The progress. */
  readonly progress: ExportProgress;
}

/** The final answer of a build. */
export type ExportResult =
  | {
      readonly id: number;
      readonly ok: true;
      readonly kind: ExportKind;
      /** The file; transferred, not copied. SVG is UTF-8 text. */
      readonly bytes: ArrayBuffer;
      /** Media type of the file. */
      readonly mime: string;
      /** Pages of a PDF, null for SVG. */
      readonly pageCount: number | null;
      /** Build time in milliseconds. */
      readonly durationMs: number;
    }
  | { readonly id: number; readonly ok: false; readonly error: ExportWorkerError };

/** Everything the worker posts back. */
export type ExportMessage = ExportProgressMessage | ExportResult;

/** The outcome `run` resolves with: a final answer, or a mark that a newer request or a cancel replaced this one. */
export type ExportOutcome = ExportResult | { readonly id: number; readonly stale: true };
