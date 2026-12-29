/** Pattern document repository port (ADR-549): the working copy that autosave replaces, and its unchanging versions. */
import type {
  ListPatternDocumentsQuery,
  Page,
  PatternDocumentDetail,
  PatternDocumentListItem,
  PatternDocumentVersion,
  PatternDocumentVersionDetail,
  SavePatternDocumentResult,
} from "@tafsila/schemas";
import type { DocumentReplacement, StorableDocument } from "../domain/pattern-document";
import type { AuthContext } from "./token-verifier";

/** A document to store, already checked. */
export interface NewPatternDocument extends StorableDocument {
  /** The pattern version it was made from. */
  readonly sourceVersionId: string | null;
  /** Time of the call. */
  readonly now: Date;
}

/**
 * Stores and reads pattern documents. Another workshop's document or version behaves as if it did not exist. Methods that
 * store content throw PATTERN_DOCUMENT_STORAGE_FULL when the workshop stores too much (a trigger of the
 * database decides; the memory fake has no such limit).
 */
export interface PatternDocumentRepository {
  /**
   * Stores a document at revision 1 together with its `start` version.
   *
   * @param ctx - Verified caller.
   * @param input - The document.
   * @returns The stored document.
   * @throws {NotFoundError} When the source version is not the caller's.
   * @throws {AppError} PATTERN_DOCUMENT_TOO_LARGE.
   */
  create(ctx: AuthContext, input: NewPatternDocument): Promise<PatternDocumentDetail>;
  /**
   * Lists documents without their content, last changed first.
   *
   * @param ctx - Verified caller.
   * @param query - Filters and paging.
   * @returns One page.
   */
  list(ctx: AuthContext, query: ListPatternDocumentsQuery): Promise<Page<PatternDocumentListItem>>;
  /**
   * Reads one document as it is stored.
   *
   * @param ctx - Verified caller.
   * @param id - Document id.
   * @returns The document, or undefined when missing or not the caller's.
   */
  get(ctx: AuthContext, id: string): Promise<PatternDocumentDetail | undefined>;
  /**
   * Replaces the working copy in one transaction under the lock of the document: decides with `decideReplace`, keeps the
   * current state as an `auto` version when asked, and deletes the `auto` versions above the limit.
   *
   * @param ctx - Verified caller.
   * @param id - Document id.
   * @param next - The new working copy.
   * @returns Where the document is now, or undefined when missing or not the caller's.
   * @throws {AppError} PATTERN_DOCUMENT_CONFLICT, PATTERN_DOCUMENT_ORIGIN_LOCKED or PATTERN_DOCUMENT_TOO_LARGE.
   */
  replace(
    ctx: AuthContext,
    id: string,
    next: DocumentReplacement,
  ): Promise<SavePatternDocumentResult | undefined>;
  /**
   * Deletes a document with its versions.
   *
   * @param ctx - Verified caller.
   * @param id - Document id.
   * @returns False when missing or not the caller's.
   */
  remove(ctx: AuthContext, id: string): Promise<boolean>;
  /**
   * Lists the versions of a document without their content, newest first.
   *
   * @param ctx - Verified caller.
   * @param id - Document id.
   * @returns The versions, or undefined when the document is missing or not the caller's.
   */
  listVersions(ctx: AuthContext, id: string): Promise<PatternDocumentVersion[] | undefined>;
  /**
   * Reads one version as it is stored.
   *
   * @param ctx - Verified caller.
   * @param id - Document id.
   * @param versionId - Version id.
   * @returns The version, or undefined when missing or not the caller's.
   */
  getVersion(
    ctx: AuthContext,
    id: string,
    versionId: string,
  ): Promise<PatternDocumentVersionDetail | undefined>;
  /**
   * Keeps the working copy as a `manual` version under the lock of the document (`decideKeep`).
   *
   * @param ctx - Verified caller.
   * @param id - Document id.
   * @param input - Revision the caller last saw and the time.
   * @returns The new version, or the newest one when it already holds this state; undefined when the document is missing.
   * @throws {AppError} PATTERN_DOCUMENT_CONFLICT or PATTERN_DOCUMENT_VERSION_LIMIT.
   */
  keepVersion(
    ctx: AuthContext,
    id: string,
    input: { readonly baseRevision: number; readonly now: Date },
  ): Promise<PatternDocumentVersion | undefined>;
  /**
   * Deletes one version, never the `start` one.
   *
   * @param ctx - Verified caller.
   * @param id - Document id.
   * @param versionId - Version id.
   * @returns False when nothing was deleted.
   */
  removeVersion(ctx: AuthContext, id: string, versionId: string): Promise<boolean>;
}
