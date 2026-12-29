/**
 * Rules of stored pattern documents (ADR-549): what may be stored, who may change the origin, and which versions are kept.
 * The repositories read the stored state under a lock and ask these functions what to do, so both adapters behave alike.
 */
import { isDeepStrictEqual } from "node:util";
import { openPatternDocument, PatternDocumentError } from "@tafsila/pattern-document";
import {
  titleSchema,
  type DocumentVersionKind,
  type PatternCategory,
  type PatternDocument,
} from "@tafsila/schemas";
import { AppError } from "./errors";

/** A save keeps the state it replaces when the newest version is at least this old. */
export const AUTO_VERSION_INTERVAL_MS = 600_000;
/** Newest `auto` versions kept per document. */
export const AUTO_VERSIONS_KEPT = 20;
/** Most `manual` versions per document, against abuse. */
export const MANUAL_VERSIONS_MAX = 50;
/** Most problems listed in one refusal. */
const MAX_REPORTED_PROBLEMS = 20;

/** Half of a surrogate pair without the other half. */
const LONE_SURROGATE = /\p{Surrogate}/u;

/**
 * Most list items (pieces, nodes, edges, ...) of one document, far above the 2,000-node stress case. The schema reports a
 * problem for every wrong item, so 1 MB of zeros would otherwise cost half a gigabyte of memory.
 */
export const MAX_DOCUMENT_ITEMS = 20_000;

/** Most bytes the documents and versions of one workshop take in the database, compressed: a fifth of the free plan. */
export const MAX_STORED_BYTES = 100_000_000;

/** The origin of a document. */
type Origin = PatternDocument["origin"];

/** A checked document with the copies its row keeps for the list. */
export interface StorableDocument {
  /** The document in the current format version. */
  readonly document: PatternDocument;
  /** Its title, trimmed. */
  readonly title: string;
  /** Its category, if it has one. */
  readonly category: PatternCategory | null;
}

/**
 * Refuses a document, naming the problems by path.
 *
 * @param problems - Path and code of each problem.
 * @returns The error to throw.
 */
function invalidDocument(problems: readonly (readonly [path: string, code: string])[]): AppError {
  return new AppError("PATTERN_DOCUMENT_INVALID", {
    details: { fields: Object.fromEntries(problems.slice(0, MAX_REPORTED_PROBLEMS)) },
  });
}

/**
 * Opens a posted or stored document in the current format version.
 *
 * @param raw - Parsed JSON.
 * @returns The document.
 * @throws {AppError} PATTERN_DOCUMENT_TOO_NEW or PATTERN_DOCUMENT_INVALID.
 */
export function openStored(raw: unknown): PatternDocument {
  try {
    return openPatternDocument(raw);
  } catch (error) {
    if (!(error instanceof PatternDocumentError)) throw error;
    if (error.code === "DOCUMENT_TOO_NEW") throw new AppError("PATTERN_DOCUMENT_TOO_NEW");
    if (error.code === "DOCUMENT_VERSION_UNKNOWN") throw invalidDocument([["schemaVersion", error.code]]);
    throw invalidDocument(error.issues.map((issue) => [issue.path || "document", issue.message]));
  }
}

/**
 * Finds text PostgreSQL cannot keep in `jsonb`: a NUL character or half of a surrogate pair.
 *
 * @param value - Plain JSON data.
 * @param path - Path of the value.
 * @returns Path of the first such text, or undefined.
 */
function unstorableText(value: unknown, path: string): string | undefined {
  if (typeof value === "string") return value.includes("\0") || LONE_SURROGATE.test(value) ? path : undefined;
  if (typeof value !== "object" || value === null) return undefined;
  for (const [key, child] of Object.entries(value)) {
    const found = unstorableText(child, path ? `${path}.${key}` : key);
    if (found !== undefined) return found;
  }
  return undefined;
}

/**
 * Counts the list items of raw JSON up to a limit. It walks with a list and not with recursion, because hostile JSON can
 * be nested deeper than the call stack.
 *
 * @param raw - Parsed JSON.
 * @returns True when there are more than {@link MAX_DOCUMENT_ITEMS}.
 */
function hasTooManyItems(raw: unknown): boolean {
  const open: unknown[] = [raw];
  let items = 0;
  while (open.length > 0) {
    const value = open.pop();
    if (typeof value !== "object" || value === null) continue;
    if (Array.isArray(value)) items += value.length;
    if (items > MAX_DOCUMENT_ITEMS) return true;
    for (const child of Object.values(value)) open.push(child);
  }
  return false;
}

/**
 * Checks everything about a document that does not depend on what is stored.
 *
 * @param raw - Parsed JSON of any format version.
 * @returns The document to store, its title trimmed.
 * @throws {AppError} PATTERN_DOCUMENT_TOO_NEW or PATTERN_DOCUMENT_INVALID.
 */
export function prepareDocument(raw: unknown): StorableDocument {
  if (hasTooManyItems(raw)) throw invalidDocument([["document", "TOO_MANY_ITEMS"]]);
  const opened = openStored(raw);
  const title = titleSchema.safeParse(opened.title);
  if (!title.success) throw invalidDocument([["title", "TITLE_LENGTH"]]);
  const unstorable = unstorableText(opened, "");
  if (unstorable !== undefined) throw invalidDocument([[unstorable, "TEXT_NOT_STORABLE"]]);
  return {
    document: { ...opened, title: title.data },
    title: title.data,
    category: opened.category ?? null,
  };
}

/**
 * Refuses a changed origin: the plan of a workshop decides by it which tool made the drawing (ADR-535). An engine
 * document may become detached, never attached again, except when an older version is restored.
 *
 * @param stored - Origin of the stored document.
 * @param sent - Origin of the new one.
 * @param restoring - True when the new one is a version of the same document.
 * @throws {AppError} PATTERN_DOCUMENT_ORIGIN_LOCKED.
 */
export function assertSameOrigin(stored: Origin, sent: Origin, restoring = false): void {
  const detached = sent.kind === "engine" && (sent.detached || restoring);
  const expected = stored.kind === "engine" && detached ? { ...stored, detached: true } : stored;
  const actual = sent.kind === "engine" && detached ? { ...sent, detached: true } : sent;
  if (!isDeepStrictEqual(expected, actual)) throw new AppError("PATTERN_DOCUMENT_ORIGIN_LOCKED");
}

/** The newest version of a document, as the rules see it. */
export interface NewestVersion {
  /** Why it exists. */
  readonly kind: DocumentVersionKind;
  /** When it was made. */
  readonly createdAt: Date;
  /** Whether it equals the stored working copy. */
  readonly sameAsStored: boolean;
}

/** The stored state a change is decided on, read under the lock of the document. */
export interface StoredState {
  /** Current revision. */
  readonly revision: number;
  /** Origin of the working copy. */
  readonly origin: Origin;
  /** Whether the working copy equals the document that was sent. */
  readonly sameAsSent: boolean;
  /** The newest version, if any. */
  readonly newest: NewestVersion | undefined;
}

/** A new working copy and why it comes. */
export interface DocumentReplacement extends StorableDocument {
  /** Revision the caller last saw. */
  readonly baseRevision: number;
  /** Time of the call. */
  readonly now: Date;
  /** The version being restored; absent for a save. */
  readonly restoredVersionId?: string;
}

/**
 * Tells whether the working copy must be kept as an `auto` version before it is replaced.
 *
 * @param newest - The newest version.
 * @param now - Time of the change.
 * @param restoring - A restore keeps it however recent the newest version is.
 * @returns True when it must be kept.
 */
export function shouldSnapshot(newest: NewestVersion | undefined, now: Date, restoring: boolean): boolean {
  if (!newest) return true;
  if (newest.sameAsStored) return false;
  return restoring || now.getTime() - newest.createdAt.getTime() >= AUTO_VERSION_INTERVAL_MS;
}

/**
 * Decides what a save or a restore does. A document equal to the stored one is a success at any revision, so a call whose
 * answer was lost can be sent again.
 *
 * @param stored - The stored state.
 * @param next - The new working copy.
 * @returns Nothing to do, or replace, perhaps after keeping the current state.
 * @throws {AppError} PATTERN_DOCUMENT_CONFLICT or PATTERN_DOCUMENT_ORIGIN_LOCKED.
 */
export function decideReplace(
  stored: StoredState,
  next: DocumentReplacement,
): "unchanged" | "replace" | "snapshot-and-replace" {
  if (stored.sameAsSent) return "unchanged";
  if (stored.revision !== next.baseRevision) throw new AppError("PATTERN_DOCUMENT_CONFLICT");
  const restoring = next.restoredVersionId !== undefined;
  assertSameOrigin(stored.origin, next.document.origin, restoring);
  return shouldSnapshot(stored.newest, next.now, restoring) ? "snapshot-and-replace" : "replace";
}

/**
 * Decides whether keeping the current state makes a new `manual` version. The same state is kept once, so a call whose
 * answer was lost can be sent again.
 *
 * @param stored - The stored state and the number of `manual` versions.
 * @param baseRevision - Revision the caller last saw.
 * @returns Whether to add a version or answer with the newest one.
 * @throws {AppError} PATTERN_DOCUMENT_CONFLICT or PATTERN_DOCUMENT_VERSION_LIMIT.
 */
export function decideKeep(
  stored: Pick<StoredState, "revision" | "newest"> & { readonly manualCount: number },
  baseRevision: number,
): "add" | "reuse" {
  if (stored.revision !== baseRevision) throw new AppError("PATTERN_DOCUMENT_CONFLICT");
  if (stored.newest?.kind === "manual" && stored.newest.sameAsStored) return "reuse";
  if (stored.manualCount >= MANUAL_VERSIONS_MAX) throw new AppError("PATTERN_DOCUMENT_VERSION_LIMIT");
  return "add";
}

/**
 * Picks the `auto` versions to delete so that the newest {@link AUTO_VERSIONS_KEPT} stay.
 *
 * @param autoIds - Ids of the `auto` versions, newest first.
 * @param restoredId - The version being restored; it is kept in place of the oldest other one, so the restore can be repeated.
 * @returns Ids to delete.
 */
export function versionsToPrune(autoIds: readonly string[], restoredId?: string): string[] {
  const excess = Math.max(0, autoIds.length - AUTO_VERSIONS_KEPT);
  return excess === 0 ? [] : autoIds.filter((id) => id !== restoredId).slice(-excess);
}
