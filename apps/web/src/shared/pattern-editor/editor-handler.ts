/** The editor worker's logic without `self`: opens a document, draws one piece, checks the drawing, imports a file (issues #550, #551). */
import { buildPatternScene, buildScenePiece } from "@tafsila/engine";
import { ImportError, type MadeImport } from "@tafsila/pattern-document";
import { finishPiece, toPatternResult } from "@tafsila/pattern-document/adapter";
import { makeImportDocument, readSvgDrawing } from "@tafsila/pattern-document/import";
import type { LoneScenePiece } from "@tafsila/engine/viewer";
import type { PatternDocument } from "@tafsila/schemas";
import { toWorkerError } from "../pattern-preview/worker-error";
import type { EditorAnswers, EditorCheck, EditorJobs, EditorRequest, EditorResponse } from "./protocol";

/**
 * One piece ready to draw.
 *
 * @param doc - The document.
 * @param pieceId - One of its pieces.
 * @returns The piece in its own coordinates.
 */
function scenePieceOf(doc: PatternDocument, pieceId: string): LoneScenePiece {
  return buildScenePiece(finishPiece(doc, pieceId)!.piece);
}

/**
 * Checks a drawing.
 *
 * @param job - The document.
 * @param job.doc - The document.
 * @returns The report and the scene it points into.
 */
function check({ doc }: EditorJobs["check"]): EditorCheck {
  const result = toPatternResult(doc);
  return { report: result.validation, scene: buildPatternScene(result) };
}

/**
 * Draws a document that was just read from the server.
 *
 * @param job - The document.
 * @param job.doc - The document.
 * @returns Its pieces and its report.
 */
function open({ doc }: EditorJobs["open"]): EditorAnswers["open"] {
  return { pieces: doc.pieces.map((piece) => scenePieceOf(doc, piece.id)), ...check({ doc }) };
}

/**
 * Makes a document from an imported file. It is drawn and checked once here, inside the time limit of the request, so a
 * drawing that would freeze the editor is never stored.
 *
 * @param job - The answers of the user.
 * @param job.choice - The answers of the user.
 * @returns The document and the pieces that could not be made.
 * @throws {ImportError} When a limit is passed or the document cannot be drawn.
 */
function makeImport({ choice }: EditorJobs["make-import"]): MadeImport {
  const made = makeImportDocument(choice);
  if (!made.document) return made;
  try {
    open({ doc: made.document });
  } catch {
    throw new ImportError("IMPORT_TOO_COMPLEX");
  }
  return made;
}

/**
 * Runs the work of one request.
 *
 * @param request - The request.
 * @returns Its answer.
 */
function run(request: EditorRequest): EditorAnswers[keyof EditorAnswers] {
  switch (request.kind) {
    case "open":
      return open(request.job);
    case "finish":
      return { piece: scenePieceOf(request.job.doc, request.job.doc.pieces[0]!.id) };
    case "check":
      return check(request.job);
    case "read-svg":
      return { drawing: readSvgDrawing(request.job.data) };
    case "make-import":
      return makeImport(request.job);
  }
}

/**
 * Answers one request. Never throws: a failure is an answer.
 *
 * @param request - The request.
 * @returns The answer with the request's id.
 */
export function handleEditorRequest(request: EditorRequest): EditorResponse {
  try {
    return { id: request.id, ok: true, answer: run(request) };
  } catch (error) {
    // The code alone: the message of an import must never carry text of the file.
    if (error instanceof ImportError)
      return { id: request.id, ok: false, error: { code: error.code, message: error.code } };
    return { id: request.id, ok: false, error: toWorkerError(error) };
  }
}
