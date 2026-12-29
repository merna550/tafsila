/**
 * Drizzle pattern document repository (ADR-549): every query runs as the user through withUser, and a change is one
 * transaction that locks the document row first, so two saves of one document never interleave.
 */
import type {
  ListPatternDocumentsQuery,
  Page,
  PatternDocument,
  PatternDocumentListItem,
  PatternDocumentVersion,
  SavePatternDocumentResult,
} from "@tafsila/schemas";
import { and, count, desc, eq, ilike, inArray, ne, sql } from "drizzle-orm";
import { AppError, NotFoundError } from "../../domain/errors";
import {
  decideKeep,
  decideReplace,
  versionsToPrune,
  type DocumentReplacement,
} from "../../domain/pattern-document";
import type { PatternDocumentRepository } from "../../ports/pattern-document-repository";
import { escapeLike } from "./escape-like";
import { patternDocuments, patternDocumentVersions } from "./pattern-documents-schema";
import { safeDbError } from "./safe-db-error";
import type { Tx, WithUser } from "./with-user";

/** Hooks that let a DB test break a step inside the transaction to prove the rollback. */
export interface PatternDocumentRepositoryHooks {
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
/** Columns of a version without its content. */
const versionColumns = {
  id: patternDocumentVersions.id,
  versionNo: patternDocumentVersions.versionNo,
  kind: patternDocumentVersions.kind,
  createdAt: patternDocumentVersions.createdAt,
};

/** A row with dates, as the driver returns it. */
type Dated<T> = Omit<T, "createdAt" | "updatedAt"> & { [K in keyof T & ("createdAt" | "updatedAt")]: Date };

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
 * Maps a version row to the API shape.
 *
 * @param row - Row, with or without its content.
 * @returns The version with an ISO time.
 */
function toVersion<T extends Dated<PatternDocumentVersion>>(
  row: T,
): Omit<T, "createdAt"> & { createdAt: string } {
  return { ...row, createdAt: row.createdAt.toISOString() };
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
 * Locks a document and reads what the rules need. The newest version is read in a second statement, after the lock, so it
 * is never older than the locked row.
 *
 * @param tx - Transaction of the caller.
 * @param id - Document id.
 * @param sent - Document to compare with the working copy.
 * @returns The state, or undefined when the document is not visible.
 */
async function lockState(tx: Tx, id: string, sent?: PatternDocument) {
  const [row] = await tx
    .select({
      revision: patternDocuments.revision,
      lastVersionNo: patternDocuments.lastVersionNo,
      updatedAt: patternDocuments.updatedAt,
      origin: sql<PatternDocument["origin"]>`${patternDocuments.document} -> 'origin'`,
      sameAsSent: sent
        ? sql<boolean>`${patternDocuments.document} = ${JSON.stringify(sent)}::jsonb`
        : sql<boolean>`false`,
    })
    .from(patternDocuments)
    .where(eq(patternDocuments.id, id))
    .for("update");
  if (!row) return undefined;
  const [newest] = await tx
    .select({
      ...versionColumns,
      sameAsStored: sql<boolean>`${patternDocumentVersions.document} = ${patternDocuments.document}`,
    })
    .from(patternDocumentVersions)
    .innerJoin(patternDocuments, eq(patternDocuments.id, patternDocumentVersions.documentId))
    .where(eq(patternDocumentVersions.documentId, id))
    .orderBy(desc(patternDocumentVersions.versionNo))
    .limit(1);
  return { ...row, newest };
}

/**
 * Keeps the working copy as the next version, copied inside the database.
 *
 * @param tx - Transaction that holds the lock.
 * @param id - Document id.
 * @param kind - Why it is kept.
 * @param now - Time of the call.
 * @returns The version.
 */
async function addVersion(
  tx: Tx,
  id: string,
  kind: "auto" | "manual",
  now: Date,
): Promise<PatternDocumentVersion> {
  const [bumped] = await tx
    .update(patternDocuments)
    .set({ lastVersionNo: sql`${patternDocuments.lastVersionNo} + 1` })
    .where(eq(patternDocuments.id, id))
    .returning({ ownerId: patternDocuments.ownerId, versionNo: patternDocuments.lastVersionNo });
  if (!bumped) throw new Error("the locked document is gone");
  const [row] = await tx
    .insert(patternDocumentVersions)
    .values({
      ...bumped,
      documentId: id,
      kind,
      document: sql`(select d.document from ${patternDocuments} d where d.id = ${id})`,
      createdAt: now,
    })
    .returning(versionColumns);
  if (!row) throw new Error("insert returned no row");
  return toVersion(row);
}

/**
 * Deletes the `auto` versions above the limit.
 *
 * @param tx - Transaction that holds the lock.
 * @param id - Document id.
 * @param restoredId - The version being restored.
 */
async function pruneVersions(tx: Tx, id: string, restoredId: string | undefined): Promise<void> {
  const autos = await tx
    .select({ id: patternDocumentVersions.id })
    .from(patternDocumentVersions)
    .where(and(eq(patternDocumentVersions.documentId, id), eq(patternDocumentVersions.kind, "auto")))
    .orderBy(desc(patternDocumentVersions.versionNo));
  const old = versionsToPrune(
    autos.map((v) => v.id),
    restoredId,
  );
  if (old.length > 0)
    await tx.delete(patternDocumentVersions).where(inArray(patternDocumentVersions.id, old));
}

/**
 * Replaces the working copy inside the caller's transaction (see {@link PatternDocumentRepository.replace}).
 *
 * @param tx - Transaction of the user (RLS applies).
 * @param id - Document id.
 * @param next - The new working copy.
 * @param hooks - Test-only hooks.
 * @returns Where the document is now, or undefined when it is not visible.
 */
async function replaceIn(
  tx: Tx,
  id: string,
  next: DocumentReplacement,
  hooks: PatternDocumentRepositoryHooks,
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
  if (decision === "snapshot-and-replace") {
    await addVersion(tx, id, "auto", next.now);
    await pruneVersions(tx, id, next.restoredVersionId);
    hooks.afterSnapshot?.();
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
 * The version half of the repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns The version methods.
 */
function versionQueries(
  withUser: WithUser,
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
    keepVersion: (ctx, id, { baseRevision, now }) =>
      mapped("version insert", () =>
        withUser(ctx, async (tx) => {
          const stored = await lockState(tx, id);
          if (!stored) return undefined;
          const [manual] = await tx
            .select({ total: count() })
            .from(patternDocumentVersions)
            .where(
              and(eq(patternDocumentVersions.documentId, id), eq(patternDocumentVersions.kind, "manual")),
            );
          const { newest } = stored;
          if (decideKeep({ ...stored, manualCount: manual?.total ?? 0 }, baseRevision) === "reuse" && newest)
            return toVersion({
              id: newest.id,
              versionNo: newest.versionNo,
              kind: newest.kind,
              createdAt: newest.createdAt,
            });
          return addVersion(tx, id, "manual", now);
        }),
      ),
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
 * @param hooks - Test-only hooks.
 * @returns A PatternDocumentRepository.
 */
export function createPatternDocumentRepository(
  withUser: WithUser,
  hooks: PatternDocumentRepositoryHooks = {},
): PatternDocumentRepository {
  return {
    create: (ctx, { document, title, category, sourceVersionId, now }) =>
      mapped("insert", () =>
        withUser(ctx, async (tx) => {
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
    replace: (ctx, id, next) => mapped("save", () => withUser(ctx, (tx) => replaceIn(tx, id, next, hooks))),
    remove: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const deleted = await tx
          .delete(patternDocuments)
          .where(eq(patternDocuments.id, id))
          .returning({ id: patternDocuments.id });
        return deleted.length > 0;
      }),
    ...versionQueries(withUser),
  };
}
