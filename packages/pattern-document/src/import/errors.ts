/** Why a file cannot be imported (issue #551). The texts for the user are in `docs/errors.md`. */

/** Stable codes of a refused import. */
export type ImportErrorCode =
  /** Larger than the size limit. */
  | "IMPORT_TOO_LARGE"
  /** Compressed (`.svgz`). */
  | "IMPORT_COMPRESSED"
  /** Not an SVG drawing, broken XML or not UTF-8. */
  | "IMPORT_NOT_SVG"
  /** Declares entities or an internal document type. */
  | "IMPORT_HAS_ENTITIES"
  /** Too many elements, commands, lines or nodes. */
  | "IMPORT_TOO_COMPLEX"
  /** No closed line that could be a piece. */
  | "IMPORT_NO_PIECES"
  /** Larger than 20 m or too small to be a piece at the chosen size. */
  | "IMPORT_OUT_OF_RANGE"
  /** The worker was stopped. */
  | "IMPORT_TIMEOUT";

/** Thrown when a file cannot be imported. It carries only the code, never text or the name of the file. */
export class ImportError extends Error {
  /**
   * Creates the error.
   *
   * @param code - Why.
   */
  constructor(readonly code: ImportErrorCode) {
    super(code);
    this.name = "ImportError";
  }
}
