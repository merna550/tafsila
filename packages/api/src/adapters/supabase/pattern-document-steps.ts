/**
 * Steps of a pattern document write (ADR-549). Each runs inside the transaction of the repository, as the user, so RLS
 * applies to all of them.
 */
import type { PatternDocument, PatternDocumentVersion } from "@tafsila/schemas";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { AppError } from "../../domain/errors";
import { versionsToPrune } from "../../domain/pattern-document";
import { patternDocuments, patternDocumentVersions } from "./pattern-documents-schema";
import type { Tx } from "./with-user";

/** Columns of a version without its content. */
export const versionColumns = {
  id: patternDocumentVersions.id,
  versionNo: patternDocumentVersions.versionNo,
  kind: patternDocumentVersions.kind,
  createdAt: patternDocumentVersions.createdAt,
};

/** A row with dates, as the driver returns it. */
export type Dated<T> = Omit<T, "createdAt" | "updatedAt"> & {
  [K in keyof T & ("createdAt" | "updatedAt")]: Date;
};

/**
 * Maps a version row to the API shape.
 *
 * @param row - Row, with or without its content.
 * @returns The version with an ISO time.
 */
export function toVersion<T extends Dated<PatternDocumentVersion>>(
  row: T,
): Omit<T, "createdAt"> & { createdAt: string } {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

/**
 * Refuses more content when a workshop already stores too much, so one account cannot fill the shared database. It reads
 * the compressed sizes only, never the documents.
 *
 * @param tx - Transaction of the caller.
 * @param ownerId - Workshop that will own the content.
 * @param maxBytes - The limit.
 * @throws {AppError} PATTERN_DOCUMENT_STORAGE_FULL.
 */
export async function assertRoom(tx: Tx, ownerId: string, maxBytes: number): Promise<void> {
  const size = sql<number>`coalesce(sum(pg_column_size(document)), 0)::float8`;
  const own = eq(patternDocuments.ownerId, ownerId);
  const [documents] = await tx.select({ bytes: size }).from(patternDocuments).where(own);
  const ids = tx.select({ id: patternDocuments.id }).from(patternDocuments).where(own);
  const [versions] = await tx
    .select({ bytes: size })
    .from(patternDocumentVersions)
    .where(inArray(patternDocumentVersions.documentId, ids));
  if ((documents?.bytes ?? 0) + (versions?.bytes ?? 0) > maxBytes)
    throw new AppError("PATTERN_DOCUMENT_STORAGE_FULL");
}

/** What the rules read from a locked document. */
export interface LockedState {
  readonly ownerId: string;
  readonly revision: number;
  readonly lastVersionNo: number;
  readonly updatedAt: Date;
  readonly origin: PatternDocument["origin"];
  /** The working copy equals the sent document. */
  readonly sameAsSent: boolean;
  /** The newest version; `sameAsStored` when it equals the working copy. */
  readonly newest: (Dated<PatternDocumentVersion> & { readonly sameAsStored: boolean }) | undefined;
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
export async function lockState(
  tx: Tx,
  id: string,
  sent?: PatternDocument,
): Promise<LockedState | undefined> {
  const [row] = await tx
    .select({
      ownerId: patternDocuments.ownerId,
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
export async function addVersion(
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
export async function pruneVersions(tx: Tx, id: string, restoredId: string | undefined): Promise<void> {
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
