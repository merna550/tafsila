/** Opens stored documents of any known version (spike #541). */
import { PATTERN_DOCUMENT_VERSION, patternDocumentSchema, type PatternDocument } from "@tafsila/schemas";

/** Turns a document of one version into the next one. */
type Migration = (doc: Record<string, unknown>) => Record<string, unknown>;

/** Migrations by the version they start from. Empty while version 1 is the only one. */
const MIGRATIONS: Readonly<Record<number, Migration>> = {};

/** Why a stored document cannot be opened. */
export class PatternDocumentError extends Error {
  /**
   * Creates the error.
   *
   * @param code - Stable code the page turns into text.
   * @param message - Technical message for logs.
   */
  constructor(
    readonly code: "DOCUMENT_INVALID" | "DOCUMENT_TOO_NEW" | "DOCUMENT_VERSION_UNKNOWN",
    message: string,
  ) {
    super(message);
    this.name = "PatternDocumentError";
  }
}

/**
 * Reads a stored document, upgrading older versions step by step.
 *
 * @param raw - Parsed JSON.
 * @returns A valid document of the current version.
 * @throws {PatternDocumentError} For an unknown version or content that fails the schema.
 */
export function openPatternDocument(raw: unknown): PatternDocument {
  let doc = (raw ?? {}) as Record<string, unknown>;
  let version = doc["schemaVersion"];
  if (typeof version !== "number")
    throw new PatternDocumentError("DOCUMENT_VERSION_UNKNOWN", "schemaVersion is missing");
  if (version > PATTERN_DOCUMENT_VERSION)
    throw new PatternDocumentError("DOCUMENT_TOO_NEW", `schemaVersion ${version} is newer than this app`);
  while (version !== PATTERN_DOCUMENT_VERSION) {
    const migrate = MIGRATIONS[version as number];
    if (!migrate)
      throw new PatternDocumentError("DOCUMENT_VERSION_UNKNOWN", `No migration from ${String(version)}`);
    doc = migrate(doc);
    version = doc["schemaVersion"];
  }
  const parsed = patternDocumentSchema.safeParse(doc);
  if (!parsed.success) throw new PatternDocumentError("DOCUMENT_INVALID", parsed.error.message);
  return parsed.data;
}
