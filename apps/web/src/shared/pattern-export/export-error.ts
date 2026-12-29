/** Maps an export worker error to the shared error display (ADR-030/072); the browser-only codes are listed in docs/errors.md. */
import ar from "@messages/ar.json";
import en from "@messages/en.json";
import { ApiError } from "../api";
import { previewErrorToApiError } from "../pattern-preview/preview-error";
import type { ExportWorkerError } from "./protocol";

/** Bilingual text of the browser-only export codes, read from `messages/` so no technical text is shown. */
const EXPORT_ERRORS = {
  DOCUMENT_BROKEN: { ar: ar.patternExport.errors.broken, en: en.patternExport.errors.broken },
  FONT_LOAD_FAILED: { ar: ar.patternExport.errors.font, en: en.patternExport.errors.font },
  PATTERN_INVALID: { ar: ar.patternExport.errors.invalid, en: en.patternExport.errors.invalid },
  PDF_BUILD_FAILED: { ar: ar.patternExport.errors.build, en: en.patternExport.errors.build },
  WORKER_FAILED: { ar: ar.patternExport.errors.build, en: en.patternExport.errors.build },
} as const;

/** Reaction group per code: a missing font is a connection problem, an invalid pattern is a validation problem. */
const KINDS = {
  DOCUMENT_BROKEN: "validation",
  FONT_LOAD_FAILED: "network",
  PATTERN_INVALID: "validation",
  PDF_BUILD_FAILED: "unknown",
  WORKER_FAILED: "unknown",
} as const;

/**
 * Puts the names of the broken pieces into a text.
 *
 * @param text - A message; only the one of a broken drawing has a place for them.
 * @param error - The error with its details.
 * @param locale - Language of the names.
 * @returns The text.
 */
function withPieces(text: string, error: ExportWorkerError, locale: "ar" | "en"): string {
  const names = (error.details ?? []).map((name) => name[locale]);
  return text.replace("{pieces}", names.join(locale === "ar" ? "، " : ", "));
}

/**
 * Builds the ApiError for a failed export. Engine input errors keep their own text; the export codes get
 * a short text with a retry; anything else is an unexpected client error.
 *
 * @param error - The error the worker posted.
 * @returns An ApiError for `routeError` and the dialog.
 */
export function exportErrorToApiError(error: ExportWorkerError): ApiError {
  if (error.code in EXPORT_ERRORS) {
    const text = EXPORT_ERRORS[error.code as keyof typeof EXPORT_ERRORS];
    const kind = KINDS[error.code as keyof typeof KINDS];
    return new ApiError({
      code: error.code,
      kind,
      status: 0,
      messageAr: withPieces(text.ar, error, "ar"),
      messageEn: withPieces(text.en, error, "en"),
    });
  }
  return previewErrorToApiError(error);
}
