/**
 * Drizzle pattern document repository (ADR-549): every query runs as the user through withUser, and a change is one
 * transaction that locks the document row first, so two saves of one document never interleave.
 */
import type {
  ListPatternDocumentsQuery,
  Page,
  PatternDocumentListItem,
  PatternDocumentVersion,
  SavePatternDocumentResult,
} from "@tafsila/schemas";
import { and, count, desc, eq, ilike, ne } from "drizzle-orm";
import { AppError, NotFoundError } from "../../domain/errors";
import {
  decideKeep,
  decideReplace,
  MAX_STORED_BYTES,
  type DocumentReplacement,
} from "../../domain/pattern-document";
import type { PatternDocumentRepository } from "../../ports/pattern-document-repository";
import { escapeLike } from "./escape-like";
import { patternDocuments, patternDocumentVersions } from "./pattern-documents-schema";
import {
  addVersion,
  assertRoom,
  lockState,
  pruneVersions,
  toVersion,
  versionColumns,
  type Dated,
} from "./pattern-document-steps";
import { safeDbError } from "./safe-db-error";
import type { Tx, WithUser } from "./with-user";

/** What a DB test may change: a smaller limit, and a step that fails to prove the rollback. */
export interface PatternDocumentRepositoryOptions {
  /** Most bytes of one workshop. */
  readonly maxStoredBytes?: number;
  /** Called after the current state is kept and before the working copy is replaced. */
  readonly afterSnapshot?: () => void;
}

/** Columns of a document without its content. */
const listColumns = {
  id: patternDocuments.id,
  title: patternDocuments.title,
  category: patternDocuments.category,
  originKind: patternDocuments.originKind,
  sourceVersionId: patternDocuments.sourceVersionId,
  revision: patternDocuments.revision,
  lastVersionNo: patternDocuments.lastVersionNo,
  createdAt: patternDocuments.createdAt,
  updatedAt: patternDocuments.updatedAt,
};
/**
 * Maps a document row to the API shape.
 *
 * @param row - Row without its content.
 * @returns The list item with ISO times.
 */
function toListItem(row: Dated<PatternDocumentListItem>): PatternDocumentListItem {
  return { ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

/**
 * Runs a write and turns the refusals of the database into domain errors. The driver repeats the whole document in its
 * message, and labels can hold a client's name, so any other error leaves without it.
 *
 * @param what - What is done, for the log.
 * @param run - The write.
 * @returns Its result.
 */
async function mapped<T>(what: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof AppError) throw error;
    const constraint = (error as { cause?: { constraint_name?: unknown } }).cause?.constraint_name;
    if (typeof constraint === "string" && constraint.endsWith("_document_size"))
      throw new AppError("PATTERN_DOCUMENT_TOO_LARGE");
    if (constraint === "pattern_documents_source_version_fk") throw new NotFoundError("version");
    throw safeDbError(`pattern document ${what} failed`, error);
  }
}

/**
 * Replaces the working copy inside the caller's transaction (see {@link PatternDocumentRepository.replace}).
 *
 * @param tx - Transaction of the user (RLS applies).
 * @param id - Document id.
 * @param next - The new working copy.
 * @param options - Limit, and what a test changes.
 * @returns Where the document is now, or undefined when it is not visible.
 */
async function replaceIn(
  tx: Tx,
  id: string,
  next: DocumentReplacement,
  options: PatternDocumentRepositoryOptions,
): Promise<SavePatternDocumentResult | undefined> {
  const stored = await lockState(tx, id, next.document);
  if (!stored) return undefined;
  const decision = decideReplace(stored, next);
  if (decision === "unchanged")
    return {
      revision: stored.revision,
      lastVersionNo: stored.lastVersionNo,
      updatedAt: stored.updatedAt.toISOString(),
    };
  await assertRoom(tx, stored.ownerId, options.maxStoredBytes ?? MAX_STORED_BYTES);
  if (decision === "snapshot-and-replace") {
    await addVersion(tx, id, "auto", next.now);
    await pruneVersions(tx, id, next.restoredVersionId);
    options.afterSnapshot?.();
  }
  const [row] = await tx
    .update(patternDocuments)
    .set({
      title: next.title,
      category: next.category,
      document: next.document,
      revision: stored.revision + 1,
      updatedAt: next.now,
    })
    .where(eq(patternDocuments.id, id))
    .returning({ revision: patternDocuments.revision, lastVersionNo: patternDocuments.lastVersionNo });
  if (!row) throw new Error("the locked document is gone");
  return { ...row, updatedAt: next.now.toISOString() };
}

/**
 * Reads one page of the list.
 *
 * @param tx - Transaction of the caller.
 * @param query - Filters and paging.
 * @returns The page.
 */
async function listIn(
  tx: Tx,
  { q, sourceVersionId, limit, offset }: ListPatternDocumentsQuery,
): Promise<Page<PatternDocumentListItem>> {
  const where = and(
    q ? ilike(patternDocuments.title, `%${escapeLike(q)}%`) : undefined,
    sourceVersionId ? eq(patternDocuments.sourceVersionId, sourceVersionId) : undefined,
  );
  const rows = await tx
    .select(listColumns)
    .from(patternDocuments)
    .where(where)
    .orderBy(desc(patternDocuments.updatedAt), desc(patternDocuments.id))
    .limit(limit)
    .offset(offset);
  const [counted] = await tx.select({ total: count() }).from(patternDocuments).where(where);
  return { items: rows.map(toListItem), total: counted?.total ?? 0, limit, offset };
}

/**
 * Keeps the working copy as a `manual` version inside the caller's transaction.
 *
 * @param tx - Transaction of the user (RLS applies).
 * @param id - Document id.
 * @param call - Revision the page saw, and the time.
 * @param maxBytes - Most bytes of one workshop.
 * @returns The version, or undefined when the document is not visible.
 */
async function keepIn(
  tx: Tx,
  id: string,
  { baseRevision, now }: { readonly baseRevision: number; readonly now: Date },
  maxBytes: number,
): Promise<PatternDocumentVersion | undefined> {
  const stored = await lockState(tx, id);
  if (!stored) return undefined;
  const [manual] = await tx
    .select({ total: count() })
    .from(patternDocumentVersions)
    .where(and(eq(patternDocumentVersions.documentId, id), eq(patternDocumentVersions.kind, "manual")));
  const { newest } = stored;
  if (decideKeep({ ...stored, manualCount: manual?.total ?? 0 }, baseRevision) === "reuse" && newest) {
    const { id: newestId, versionNo, kind, createdAt } = newest;
    return toVersion({ id: newestId, versionNo, kind, createdAt });
  }
  await assertRoom(tx, stored.ownerId, maxBytes);
  return addVersion(tx, id, "manual", now);
}

/**
 * The version half of the repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @param maxBytes - Most bytes of one workshop.
 * @returns The version methods.
 */
function versionQueries(
  withUser: WithUser,
  maxBytes: number,
): Pick<PatternDocumentRepository, "listVersions" | "getVersion" | "keepVersion" | "removeVersion"> {
  return {
    listVersions: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const rows = await tx
          .select(versionColumns)
          .from(patternDocumentVersions)
          .where(eq(patternDocumentVersions.documentId, id))
          .orderBy(desc(patternDocumentVersions.versionNo));
        // Every document has its `start` version, so no rows means no document.
        return rows.length > 0 ? rows.map(toVersion) : undefined;
      }),
    getVersion: (ctx, id, versionId) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx
          .select({ ...versionColumns, document: patternDocumentVersions.document })
          .from(patternDocumentVersions)
          .where(and(eq(patternDocumentVersions.id, versionId), eq(patternDocumentVersions.documentId, id)));
        return row ? toVersion(row) : undefined;
      }),
    keepVersion: (ctx, id, call) =>
      mapped("version insert", () => withUser(ctx, (tx) => keepIn(tx, id, call, maxBytes))),
    removeVersion: (ctx, id, versionId) =>
      withUser(ctx, async (tx) => {
        const deleted = await tx
          .delete(patternDocumentVersions)
          .where(
            and(
              eq(patternDocumentVersions.id, versionId),
              eq(patternDocumentVersions.documentId, id),
              ne(patternDocumentVersions.kind, "start"),
            ),
          )
          .returning({ id: patternDocumentVersions.id });
        return deleted.length > 0;
      }),
  };
}

/**
 * Creates the Drizzle pattern document repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @param options - What a DB test changes.
 * @returns A PatternDocumentRepository.
 */
export function createPatternDocumentRepository(
  withUser: WithUser,
  options: PatternDocumentRepositoryOptions = {},
): PatternDocumentRepository {
  const { maxStoredBytes = MAX_STORED_BYTES } = options;
  return {
    create: (ctx, { document, title, category, sourceVersionId, now }) =>
      mapped("insert", () =>
        withUser(ctx, async (tx) => {
          await assertRoom(tx, ctx.userId, maxStoredBytes);
          const [row] = await tx
            .insert(patternDocuments)
            .values({
              ownerId: ctx.userId,
              title,
              category,
              originKind: document.origin.kind,
              sourceVersionId,
              document,
              createdAt: now,
              updatedAt: now,
            })
            .returning(listColumns);
          if (!row) throw new Error("insert returned no row");
          await tx.insert(patternDocumentVersions).values({
            documentId: row.id,
            ownerId: ctx.userId,
            versionNo: row.lastVersionNo,
            kind: "start",
            document,
            createdAt: now,
          });
          return { ...toListItem(row), document };
        }),
      ),
    list: (ctx, query) => withUser(ctx, (tx) => listIn(tx, query)),
    get: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx
          .select({ ...listColumns, document: patternDocuments.document })
          .from(patternDocuments)
          .where(eq(patternDocuments.id, id));
        return row ? { ...toListItem(row), document: row.document } : undefined;
      }),
    replace: (ctx, id, next) => mapped("save", () => withUser(ctx, (tx) => replaceIn(tx, id, next, options))),
    remove: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const deleted = await tx
          .delete(patternDocuments)
          .where(eq(patternDocuments.id, id))
          .returning({ id: patternDocuments.id });
        return deleted.length > 0;
      }),
    ...versionQueries(withUser, maxStoredBytes),
  };
}
