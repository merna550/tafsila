/** The export worker's logic without `self`: drafts the version again or takes an edited drawing, and builds the file (issues #289, #550). */
import { buildPatternScene, generatePattern, renderPrintSheet } from "@tafsila/engine";
import { buildA0Pdf, buildA4Pdf, type PdfFonts } from "@tafsila/export";
import { toPatternResult } from "@tafsila/pattern-document/adapter";
import type { PatternDocument, PatternResult, ValidationCheck } from "@tafsila/schemas";
import type { PatternScene } from "@tafsila/engine/viewer";
import {
  DOCUMENT_PROBLEMS_CODE,
  type ExportJob,
  type ExportKind,
  type ExportMessage,
  type ExportMeta,
  type ExportProgress,
  type ExportRequest,
  type ExportWorkerError,
} from "./protocol";
import { toWorkerError } from "../pattern-preview/worker-error";

/** What the handler needs from outside, so tests need no network. */
export interface ExportDeps {
  /** Loads the two PDF fonts; rejects when they cannot be fetched. */
  loadFonts(): Promise<PdfFonts>;
}

/** A finished file before it is wrapped in a message. */
interface Built {
  readonly bytes: Uint8Array;
  readonly mime: string;
  readonly pageCount: number | null;
}

/** Everything one builder reads. */
interface BuildContext {
  readonly result: PatternResult;
  readonly scene: PatternScene;
  readonly meta: ExportMeta;
  readonly deps: ExportDeps;
  readonly onProgress: (progress: ExportProgress) => void;
}

/** Makes one kind of file. */
type Builder = (context: BuildContext) => Promise<Built>;

/** A failure with a stable code that is not an engine error. */
class ExportFailure extends Error {
  /**
   * Creates the failure.
   *
   * @param code - `FONT_LOAD_FAILED` or `PDF_BUILD_FAILED`.
   * @param cause - What was thrown underneath.
   */
  constructor(
    readonly code: "FONT_LOAD_FAILED" | "PDF_BUILD_FAILED",
    cause: unknown,
  ) {
    super(cause instanceof Error ? cause.message : String(cause));
  }
}

/**
 * Builds a tiled PDF with the given package builder.
 *
 * @param build - `buildA4Pdf` or `buildA0Pdf`.
 * @param context - The drafted pattern and the helpers.
 * @returns The PDF bytes and page count.
 */
async function buildPdf(build: typeof buildA4Pdf, context: BuildContext): Promise<Built> {
  const fonts = await context.deps.loadFonts().catch((error: unknown) => {
    throw new ExportFailure("FONT_LOAD_FAILED", error);
  });
  const output = await build(context.result, context.scene, context.meta, {
    fonts,
    onProgress: (done, total) => context.onProgress({ done, total }),
  }).catch((error: unknown) => {
    throw new ExportFailure("PDF_BUILD_FAILED", error);
  });
  return { bytes: output.bytes, mime: "application/pdf", pageCount: output.pageCount };
}

/**
 * Builds the SVG print sheet (UTF-8 text).
 *
 * @param context - The drafted pattern.
 * @returns The SVG bytes; no page count.
 */
function buildSvg(context: BuildContext): Promise<Built> {
  return Promise.resolve({
    bytes: new TextEncoder().encode(renderPrintSheet(context.result)),
    mime: "image/svg+xml",
    pageCount: null,
  });
}

/** One builder per kind. */
const BUILDERS: Record<ExportKind, Builder> = {
  a4: (context) => buildPdf(buildA4Pdf, context),
  a0: (context) => buildPdf(buildA0Pdf, context),
  svg: buildSvg,
};

/**
 * Copies a view into its own buffer so it can be transferred without its neighbours.
 *
 * @param bytes - The file bytes.
 * @returns A buffer that holds exactly the bytes.
 */
function ownBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer;
}

/** Checks that mean the cut line itself is broken, so no scissors could follow it (decision 550). */
const BROKEN_CODES: ReadonlySet<string | undefined> = new Set([
  "STRUCT_OPEN_PATH",
  "STRUCT_SELF_INTERSECTION",
  "STRUCT_MISSING_SA",
]);

/**
 * Names of the pieces some checks point at.
 *
 * @param document - The drawing.
 * @param checks - The checks; a ref starts with the piece id.
 * @returns Each name once.
 */
function pieceNames(
  document: PatternDocument,
  checks: readonly ValidationCheck[],
): ExportWorkerError["details"] {
  const ids = new Set(checks.flatMap((check) => check.refs ?? []).map((ref) => ref.split("/")[0]));
  return document.pieces.filter((piece) => ids.has(piece.id)).map((piece) => piece.name);
}

/**
 * Why a drawing from the editor is not exported: its cut line is broken, or it has problems nobody accepted yet.
 *
 * @param result - The finished drawing.
 * @param document - The drawing.
 * @param isAccepted - True once the person has seen the problems.
 * @returns The reason, or null when the file can be made.
 */
function documentRefusal(
  result: PatternResult,
  document: PatternDocument,
  isAccepted: boolean,
): ExportWorkerError | null {
  const failed = result.validation.checks.filter((check) => check.status === "fail");
  const broken = failed.filter((check) => BROKEN_CODES.has(check.code));
  if (broken.length > 0)
    return {
      code: "DOCUMENT_BROKEN",
      message: "The cut line of the drawing is broken",
      details: pieceNames(document, broken),
    };
  if (failed.length === 0 || isAccepted) return null;
  return {
    code: DOCUMENT_PROBLEMS_CODE,
    message: "The drawing has problems to confirm",
    details: failed.map((check) => check.message),
  };
}

/**
 * The pattern of a job, or why there is none to print.
 *
 * @param job - A saved version or a drawing.
 * @returns The pattern and the reason not to print it.
 */
function patternOf(job: ExportJob): { result: PatternResult; refusal: ExportWorkerError | null } {
  if ("document" in job) {
    const result = toPatternResult(job.document);
    return { result, refusal: documentRefusal(result, job.document, job.acceptProblems === true) };
  }
  const { spec, measurements, options } = job.input;
  const result = generatePattern(spec, measurements, options);
  const isInvalid = result.validation.status === "fail";
  return {
    result,
    refusal: isInvalid ? { code: "PATTERN_INVALID", message: "The pattern did not pass validation" } : null,
  };
}

/**
 * Drafts the version again, or takes the drawing, and builds the requested file. Never throws: every failure is an answer.
 *
 * @param request - Kind, stored inputs or drawing, and print meta with the request id.
 * @param deps - Font loader.
 * @param onProgress - Called with the pages done so far (PDF only).
 * @returns The final answer.
 */
export async function runExport(
  request: ExportRequest,
  deps: ExportDeps,
  onProgress: (message: ExportMessage) => void,
): Promise<ExportMessage> {
  const started = performance.now();
  try {
    const { result, refusal } = patternOf(request);
    if (refusal) return { id: request.id, ok: false, error: refusal };
    const scene = buildPatternScene(result);
    const built = await BUILDERS[request.kind]({
      result,
      scene,
      meta: request.meta,
      deps,
      onProgress: (progress) => onProgress({ id: request.id, progress }),
    });
    return {
      id: request.id,
      ok: true,
      kind: request.kind,
      bytes: ownBuffer(built.bytes),
      mime: built.mime,
      pageCount: built.pageCount,
      durationMs: performance.now() - started,
    };
  } catch (error) {
    if (error instanceof ExportFailure) {
      return { id: request.id, ok: false, error: { code: error.code, message: error.message } };
    }
    return { id: request.id, ok: false, error: toWorkerError(error) };
  }
}
