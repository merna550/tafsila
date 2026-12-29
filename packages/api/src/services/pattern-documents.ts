/** Use cases of stored pattern documents (FR-EDIT-04, ADR-549): make, list, read, save and delete. */
import type {
  CreatePatternDocumentInput,
  ListPatternDocumentsQuery,
  Page,
  PatternDocumentDetail,
  PatternDocumentListItem,
  SavePatternDocumentInput,
  SavePatternDocumentResult,
} from "@tafsila/schemas";
import { fromPatternResult } from "@tafsila/pattern-document/adapter";
import { AppError, NotFoundError } from "../domain/errors";
import { assertSameOrigin, openStored, prepareDocument } from "../domain/pattern-document";
import { runPattern, storedInputs } from "../domain/run-pattern";
import type { Clock } from "../ports/clock";
import type { DesignRepository } from "../ports/design-repository";
import type { NewPatternDocument, PatternDocumentRepository } from "../ports/pattern-document-repository";
import type { PatternVersionRepository } from "../ports/pattern-version-repository";
import type { AuthContext } from "../ports/token-verifier";

/** The document repository, all most use cases need. */
export interface PatternDocumentDeps {
  readonly patternDocuments: PatternDocumentRepository;
}

/** Ports that make a document. */
export interface CreatePatternDocumentDeps extends PatternDocumentDeps {
  readonly versions: PatternVersionRepository;
  readonly designs: DesignRepository;
  readonly clock: Clock;
}

/**
 * Drafts a saved pattern version again and turns it into a document.
 *
 * @param deps - Repositories and clock.
 * @param ctx - Verified caller.
 * @param versionId - Pattern version id.
 * @returns The document to store, linked to the version.
 * @throws {NotFoundError} When the version is missing or not the caller's.
 * @throws {PatternInvalidError} When today's engine refuses its inputs.
 */
async function fromVersion(
  deps: CreatePatternDocumentDeps,
  ctx: AuthContext,
  versionId: string,
): Promise<Omit<NewPatternDocument, "now">> {
  const version = await deps.versions.get(ctx, versionId);
  const detail = version && (await deps.designs.get(ctx, version.designId));
  if (!detail) throw new NotFoundError("version");
  const { result } = runPattern(deps.clock, storedInputs(version));
  return {
    ...prepareDocument(fromPatternResult(result, { title: detail.design.title, versionId })),
    sourceVersionId: versionId,
  };
}

/**
 * Checks a posted document. The server alone makes engine documents, so one is accepted only as a copy that keeps the
 * origin of the original (ADR-535 decides the tool by it).
 *
 * @param deps - Document repository.
 * @param ctx - Verified caller.
 * @param raw - The posted document.
 * @param copyOf - Id of the original, if it is a copy.
 * @returns The document to store, linked to the version of the original.
 * @throws {NotFoundError} When the original is missing or not the caller's.
 * @throws {AppError} PATTERN_DOCUMENT_INVALID, PATTERN_DOCUMENT_TOO_NEW or PATTERN_DOCUMENT_ORIGIN_LOCKED.
 */
async function fromPosted(
  deps: PatternDocumentDeps,
  ctx: AuthContext,
  raw: unknown,
  copyOf: string | undefined,
): Promise<Omit<NewPatternDocument, "now">> {
  const prepared = prepareDocument(raw);
  if (copyOf === undefined) {
    if (prepared.document.origin.kind === "engine") throw new AppError("PATTERN_DOCUMENT_ORIGIN_LOCKED");
    return { ...prepared, sourceVersionId: null };
  }
  const original = await getPatternDocument(deps, ctx, copyOf);
  assertSameOrigin(openStored(original.document).origin, prepared.document.origin);
  return { ...prepared, sourceVersionId: original.sourceVersionId };
}

/**
 * Makes a document from a saved pattern version, a drawing, or a copy of another document.
 *
 * @param deps - Repositories and clock.
 * @param ctx - Verified caller.
 * @param input - One of the three.
 * @returns The stored document at revision 1, with its `start` version.
 * @throws {NotFoundError} When the version or the original is missing or not the caller's.
 * @throws {AppError} When the document is refused (see the two helpers) or too large.
 */
export async function createPatternDocument(
  deps: CreatePatternDocumentDeps,
  ctx: AuthContext,
  input: CreatePatternDocumentInput,
): Promise<PatternDocumentDetail> {
  const made =
    "versionId" in input
      ? await fromVersion(deps, ctx, input.versionId)
      : await fromPosted(deps, ctx, input.document, input.copyOf);
  return deps.patternDocuments.create(ctx, { ...made, now: deps.clock.now() });
}

/**
 * Lists the caller's documents, last changed first.
 *
 * @param deps - Document repository.
 * @param ctx - Verified caller.
 * @param query - Filters and paging.
 * @returns One page without the documents themselves.
 */
export function listPatternDocuments(
  deps: PatternDocumentDeps,
  ctx: AuthContext,
  query: ListPatternDocumentsQuery,
): Promise<Page<PatternDocumentListItem>> {
  return deps.patternDocuments.list(ctx, query);
}

/**
 * Reads a document in the current format version.
 *
 * @param deps - Document repository.
 * @param ctx - Verified caller.
 * @param id - Document id.
 * @returns The document and its revision.
 * @throws {NotFoundError} When missing or not the caller's.
 * @throws {AppError} PATTERN_DOCUMENT_TOO_NEW or PATTERN_DOCUMENT_INVALID when the stored one cannot be opened.
 */
export async function getPatternDocument(
  deps: PatternDocumentDeps,
  ctx: AuthContext,
  id: string,
): Promise<PatternDocumentDetail> {
  const detail = await deps.patternDocuments.get(ctx, id);
  if (!detail) throw new NotFoundError("pattern document");
  return { ...detail, document: openStored(detail.document) };
}

/**
 * Saves the working copy (autosave).
 *
 * @param deps - Document repository and clock.
 * @param ctx - Verified caller.
 * @param id - Document id.
 * @param input - The document and the revision it was based on.
 * @returns Where the stored document is now.
 * @throws {NotFoundError} When missing or not the caller's.
 * @throws {AppError} When the document is refused, based on an old revision, or changes its origin.
 */
export async function savePatternDocument(
  deps: PatternDocumentDeps & { readonly clock: Clock },
  ctx: AuthContext,
  id: string,
  input: SavePatternDocumentInput,
): Promise<SavePatternDocumentResult> {
  const saved = await deps.patternDocuments.replace(ctx, id, {
    ...prepareDocument(input.document),
    baseRevision: input.baseRevision,
    now: deps.clock.now(),
  });
  if (!saved) throw new NotFoundError("pattern document");
  return saved;
}

/**
 * Deletes a document with its versions.
 *
 * @param deps - Document repository.
 * @param ctx - Verified caller.
 * @param id - Document id.
 * @throws {NotFoundError} When missing or not the caller's.
 */
export async function deletePatternDocument(
  deps: PatternDocumentDeps,
  ctx: AuthContext,
  id: string,
): Promise<void> {
  if (!(await deps.patternDocuments.remove(ctx, id))) throw new NotFoundError("pattern document");
}
