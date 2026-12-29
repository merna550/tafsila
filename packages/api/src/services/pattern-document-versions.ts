/** Use cases of the versions of a pattern document (FR-EDIT-04, ADR-549): list, read, keep, restore and delete. */
import type {
  DocumentRevisionInput,
  PatternDocumentDetail,
  PatternDocumentVersion,
  PatternDocumentVersionDetail,
} from "@tafsila/schemas";
import { AppError, NotFoundError } from "../domain/errors";
import { openStored, prepareDocument } from "../domain/pattern-document";
import type { Clock } from "../ports/clock";
import type { AuthContext } from "../ports/token-verifier";
import { getPatternDocument, type PatternDocumentDeps } from "./pattern-documents";

/** Names one version of one document. */
export interface VersionTarget {
  /** Document id. */
  readonly id: string;
  /** Version id. */
  readonly versionId: string;
}

/**
 * Lists the versions of a document, newest first.
 *
 * @param deps - Document repository.
 * @param ctx - Verified caller.
 * @param id - Document id.
 * @returns The versions without their documents.
 * @throws {NotFoundError} When the document is missing or not the caller's.
 */
export async function listPatternDocumentVersions(
  deps: PatternDocumentDeps,
  ctx: AuthContext,
  id: string,
): Promise<PatternDocumentVersion[]> {
  const versions = await deps.patternDocuments.listVersions(ctx, id);
  if (!versions) throw new NotFoundError("pattern document");
  return versions;
}

/**
 * Reads one version in the current format version.
 *
 * @param deps - Document repository.
 * @param ctx - Verified caller.
 * @param target - Document id and version id.
 * @returns The version with its document.
 * @throws {NotFoundError} When missing or not the caller's.
 * @throws {AppError} PATTERN_DOCUMENT_TOO_NEW or PATTERN_DOCUMENT_INVALID when it cannot be opened.
 */
export async function getPatternDocumentVersion(
  deps: PatternDocumentDeps,
  ctx: AuthContext,
  target: VersionTarget,
): Promise<PatternDocumentVersionDetail> {
  const version = await deps.patternDocuments.getVersion(ctx, target.id, target.versionId);
  if (!version) throw new NotFoundError("version");
  return { ...version, document: openStored(version.document) };
}

/**
 * Keeps the stored state as a `manual` version.
 *
 * @param deps - Document repository and clock.
 * @param ctx - Verified caller.
 * @param id - Document id.
 * @param input - The revision the caller last saw.
 * @returns The version, or the newest one when it already holds this state.
 * @throws {NotFoundError} When the document is missing or not the caller's.
 * @throws {AppError} PATTERN_DOCUMENT_CONFLICT or PATTERN_DOCUMENT_VERSION_LIMIT.
 */
export async function keepPatternDocumentVersion(
  deps: PatternDocumentDeps & { readonly clock: Clock },
  ctx: AuthContext,
  id: string,
  input: DocumentRevisionInput,
): Promise<PatternDocumentVersion> {
  const version = await deps.patternDocuments.keepVersion(ctx, id, { ...input, now: deps.clock.now() });
  if (!version) throw new NotFoundError("pattern document");
  return version;
}

/**
 * Makes a version the working copy again. The current state is kept as an `auto` version first when no version holds it.
 *
 * @param deps - Document repository and clock.
 * @param ctx - Verified caller.
 * @param target - Document id and version id.
 * @param input - The revision the caller last saw.
 * @returns The document after the restore.
 * @throws {NotFoundError} When the document or the version is missing or not the caller's.
 * @throws {AppError} PATTERN_DOCUMENT_CONFLICT, or when the version cannot be opened.
 */
export async function restorePatternDocumentVersion(
  deps: PatternDocumentDeps & { readonly clock: Clock },
  ctx: AuthContext,
  target: VersionTarget,
  input: DocumentRevisionInput,
): Promise<PatternDocumentDetail> {
  const version = await deps.patternDocuments.getVersion(ctx, target.id, target.versionId);
  if (!version) throw new NotFoundError("version");
  await deps.patternDocuments.replace(ctx, target.id, {
    ...prepareDocument(version.document),
    baseRevision: input.baseRevision,
    now: deps.clock.now(),
    restoredVersionId: target.versionId,
  });
  return getPatternDocument(deps, ctx, target.id);
}

/**
 * Deletes one version. The `start` version stays, so the first state can always be restored.
 *
 * @param deps - Document repository.
 * @param ctx - Verified caller.
 * @param target - Document id and version id.
 * @throws {NotFoundError} When missing or not the caller's.
 * @throws {AppError} PATTERN_DOCUMENT_START_LOCKED.
 */
export async function deletePatternDocumentVersion(
  deps: PatternDocumentDeps,
  ctx: AuthContext,
  target: VersionTarget,
): Promise<void> {
  const versions = await listPatternDocumentVersions(deps, ctx, target.id);
  if (versions.some((v) => v.id === target.versionId && v.kind === "start"))
    throw new AppError("PATTERN_DOCUMENT_START_LOCKED");
  if (!(await deps.patternDocuments.removeVersion(ctx, target.id, target.versionId)))
    throw new NotFoundError("version");
}
