/** Opens stored documents of any known version: the one door every reader goes through (ADR-541). */
import {
  PATTERN_DOCUMENT_VERSION,
  patternDocumentSchema,
  type DocumentLayer,
  type PatternDocument,
} from "@tafsila/schemas";
import { CONSTRUCTION_LAYER, freeId } from "./layers";

/** Turns a document of one version into the next one. It returns a new object and never changes its input. */
export type DocumentMigration = (doc: Readonly<Record<string, unknown>>) => Record<string, unknown>;

/**
 * Version 2 adds open lines and guides, and a layer to draw them on. The input is not checked yet, so a list of layers
 * that is wrong stays as it is and the schema names the problem.
 *
 * @param doc - A document of version 1.
 * @returns The document of version 2.
 */
const addLinesAndGuides: DocumentMigration = (doc) => {
  const layers = Array.isArray(doc["layers"]) ? (doc["layers"] as (Partial<DocumentLayer> | null)[]) : null;
  const upgraded = { ...doc, lines: [], guides: [] };
  if (!layers?.length || layers.some((layer) => layer?.kind === CONSTRUCTION_LAYER.kind)) return upgraded;
  const id = freeId(CONSTRUCTION_LAYER.id, new Set(layers.map((layer) => layer?.id)));
  return { ...upgraded, layers: [...layers, { ...CONSTRUCTION_LAYER, id }] };
};

/** Migrations by the version they start from. */
const MIGRATIONS: Readonly<Record<number, DocumentMigration>> = { 1: addLinesAndGuides };

/** Why a stored document cannot be opened. */
export type PatternDocumentErrorCode = "DOCUMENT_INVALID" | "DOCUMENT_TOO_NEW" | "DOCUMENT_VERSION_UNKNOWN";

/** One broken rule of an invalid document. */
export interface PatternDocumentIssue {
  /** Where, as in `pieces.0.edges.2`. */
  readonly path: string;
  /** A code of `PatternDocumentIssueCode`, or the text of a basic type check. */
  readonly message: string;
}

/** Thrown when a stored document cannot be opened. The stored document is left as it is. */
export class PatternDocumentError extends Error {
  /**
   * Creates the error.
   *
   * @param code - Stable code the caller turns into text.
   * @param message - Technical message for logs.
   * @param issues - The broken rules, for `DOCUMENT_INVALID`.
   */
  constructor(
    readonly code: PatternDocumentErrorCode,
    message: string,
    readonly issues: readonly PatternDocumentIssue[] = [],
  ) {
    super(message);
    this.name = "PatternDocumentError";
  }
}

/**
 * The version a stored document says it has.
 *
 * @param raw - Parsed JSON.
 * @returns The version.
 * @throws {PatternDocumentError} DOCUMENT_VERSION_UNKNOWN when there is none.
 */
function versionOf(raw: unknown): number {
  const version = (raw as { schemaVersion?: unknown } | null | undefined)?.schemaVersion;
  if (typeof version === "number" && Number.isInteger(version)) return version;
  throw new PatternDocumentError(
    "DOCUMENT_VERSION_UNKNOWN",
    "schemaVersion is missing or not a whole number",
  );
}

/**
 * Runs the migrations from one version up to the current one.
 *
 * @param raw - Parsed JSON of that version.
 * @param version - Its version.
 * @param migrations - Migrations by the version they start from.
 * @returns The document in the current version, not checked yet.
 * @throws {PatternDocumentError} DOCUMENT_VERSION_UNKNOWN when a step is missing.
 */
function upgraded(
  raw: unknown,
  version: number,
  migrations: Readonly<Record<number, DocumentMigration>>,
): unknown {
  let doc = raw;
  for (let from = version; from < PATTERN_DOCUMENT_VERSION; from += 1) {
    const migrate = migrations[from];
    if (!migrate) throw new PatternDocumentError("DOCUMENT_VERSION_UNKNOWN", `No migration from ${from}`);
    doc = { ...migrate(doc as Record<string, unknown>), schemaVersion: from + 1 };
  }
  return doc;
}

/**
 * Reads a stored document: upgrades an older version step by step, then checks every rule.
 *
 * @param raw - Parsed JSON; never changed.
 * @param migrations - Replaced in tests only.
 * @returns A valid document of the current version.
 * @throws {PatternDocumentError} For a newer or unknown version, or content that breaks a rule.
 */
export function openPatternDocument(
  raw: unknown,
  migrations: Readonly<Record<number, DocumentMigration>> = MIGRATIONS,
): PatternDocument {
  const version = versionOf(raw);
  if (version > PATTERN_DOCUMENT_VERSION)
    throw new PatternDocumentError("DOCUMENT_TOO_NEW", `schemaVersion ${version} is newer than this app`);
  const parsed = patternDocumentSchema.safeParse(upgraded(raw, version, migrations));
  if (parsed.success) return parsed.data;
  const issues = parsed.error.issues.map((i) => ({ path: i.path.map(String).join("."), message: i.message }));
  throw new PatternDocumentError("DOCUMENT_INVALID", parsed.error.message, issues);
}
