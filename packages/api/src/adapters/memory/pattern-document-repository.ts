/** In-memory pattern document repository for tests and `pnpm api:test`; filters by owner exactly as RLS does. */
import { isDeepStrictEqual } from "node:util";
import {
  patternDocumentListItemSchema,
  type PatternDocument,
  type PatternDocumentListItem,
  type PatternDocumentVersion,
  type SavePatternDocumentResult,
  type StoredPatternDocument,
} from "@tafsila/schemas";
import {
  decideKeep,
  decideReplace,
  versionsToPrune,
  type DocumentReplacement,
} from "../../domain/pattern-document";
import type { PatternDocumentRepository } from "../../ports/pattern-document-repository";
import type {
  MemoryOptions,
  MemoryStore,
  PatternDocumentRow,
  PatternDocumentVersionRow,
} from "./memory-store";

/**
 * Copies a document as `jsonb` would keep it: no undefined fields, `-0` as `0`.
 *
 * @param document - The document.
 * @returns A separate copy.
 */
function asJson(document: object): StoredPatternDocument {
  return JSON.parse(JSON.stringify(document)) as StoredPatternDocument;
}

/**
 * Maps a stored row to the list shape; a deleted pattern version reads as null (ON DELETE SET NULL).
 *
 * @param store - Shared fake database.
 * @param row - Stored row.
 * @returns The list item.
 */
function toListItem(store: MemoryStore, row: PatternDocumentRow): PatternDocumentListItem {
  const exists = store.versions.some((v) => v.id === row.sourceVersionId);
  // Parsing drops the owner and the document (unknown keys are stripped).
  return patternDocumentListItemSchema.parse({
    ...row,
    pieceCount: (row.document as unknown as PatternDocument).pieces.length,
    sourceVersionId: exists ? row.sourceVersionId : null,
  });
}

/**
 * Maps a stored version to the list shape.
 *
 * @param row - Stored version.
 * @returns The version without its content.
 */
function toVersion({ id, versionNo, kind, createdAt }: PatternDocumentVersionRow): PatternDocumentVersion {
  return { id, versionNo, kind, createdAt };
}

/**
 * Runs a step so that a thrown refusal rejects, as in the database.
 *
 * @param step - The step.
 * @returns Its result.
 */
function attempt<T>(step: () => T): Promise<T> {
  return Promise.resolve().then(step);
}

/** What both halves of the repository share. */
interface Shared {
  /** Finds a document of the caller. */
  readonly find: (ownerId: string, id: string) => PatternDocumentRow | undefined;
  /** The versions of a document, newest first. */
  readonly versionsOf: (id: string) => PatternDocumentVersionRow[];
  /** The newest version as the rules see it. */
  readonly newestOf: (
    row: PatternDocumentRow,
  ) =>
    (Omit<PatternDocumentVersionRow, "createdAt"> & { createdAt: Date; sameAsStored: boolean }) | undefined;
  /** Keeps the working copy as the next version. */
  readonly addVersion: (
    row: PatternDocumentRow,
    kind: "start" | "auto" | "manual",
    now: Date,
  ) => PatternDocumentVersionRow;
}

/**
 * Builds the helpers on the shared store.
 *
 * @param store - Shared fake database.
 * @param newId - Id source.
 * @returns The helpers.
 */
function sharedHelpers(store: MemoryStore, newId: () => string): Shared {
  /**
   * The versions of a document, newest first.
   *
   * @param id - Document id.
   * @returns The versions.
   */
  const versionsOf: Shared["versionsOf"] = (id) =>
    store.patternDocumentVersions
      .filter((v) => v.documentId === id)
      .sort((a, b) => b.versionNo - a.versionNo);
  return {
    versionsOf,
    find: (ownerId, id) => store.patternDocuments.find((d) => d.id === id && d.ownerId === ownerId),
    newestOf: (row) => {
      const [newest] = versionsOf(row.id);
      return newest
        ? {
            ...newest,
            createdAt: new Date(newest.createdAt),
            sameAsStored: isDeepStrictEqual(newest.document, row.document),
          }
        : undefined;
    },
    addVersion: (row, kind, now) => {
      const version: PatternDocumentVersionRow = {
        id: newId(),
        documentId: row.id,
        ownerId: row.ownerId,
        versionNo: row.lastVersionNo,
        kind,
        document: row.document,
        createdAt: now.toISOString(),
      };
      store.patternDocumentVersions.push(version);
      return version;
    },
  };
}

/**
 * The version half of the repository.
 *
 * @param store - Shared fake database.
 * @param shared - Helpers.
 * @returns The version methods.
 */
function versionMethods(
  store: MemoryStore,
  { find, versionsOf, newestOf, addVersion }: Shared,
): Pick<PatternDocumentRepository, "listVersions" | "getVersion" | "keepVersion" | "removeVersion"> {
  return {
    listVersions: (ctx, id) =>
      Promise.resolve(find(ctx.userId, id) ? versionsOf(id).map(toVersion) : undefined),
    getVersion: (ctx, id, versionId) => {
      const row = find(ctx.userId, id) ? versionsOf(id).find((v) => v.id === versionId) : undefined;
      return Promise.resolve(row ? { ...toVersion(row), document: row.document } : undefined);
    },
    keepVersion: (ctx, id, { baseRevision, now }) =>
      attempt(() => {
        const row = find(ctx.userId, id);
        if (!row) return undefined;
        const manualCount = versionsOf(id).filter((v) => v.kind === "manual").length;
        const [newest] = versionsOf(id);
        if (
          decideKeep({ revision: row.revision, newest: newestOf(row), manualCount }, baseRevision) ===
            "reuse" &&
          newest
        )
          return toVersion(newest);
        row.lastVersionNo += 1;
        return toVersion(addVersion(row, "manual", now));
      }),
    removeVersion: (ctx, id, versionId) => {
      const row = find(ctx.userId, id) ? versionsOf(id).find((v) => v.id === versionId) : undefined;
      if (!row || row.kind === "start") return Promise.resolve(false);
      store.patternDocumentVersions = store.patternDocumentVersions.filter((v) => v !== row);
      return Promise.resolve(true);
    },
  };
}

/**
 * Replaces the working copy of a row (see {@link PatternDocumentRepository.replace}).
 *
 * @param store - Shared fake database.
 * @param shared - Helpers.
 * @param row - The document.
 * @param next - The new working copy.
 * @returns Where the document is now.
 */
function replaceRow(
  store: MemoryStore,
  { versionsOf, newestOf, addVersion }: Shared,
  row: PatternDocumentRow,
  next: DocumentReplacement,
): SavePatternDocumentResult {
  const document = asJson(next.document);
  const decision = decideReplace(
    {
      revision: row.revision,
      origin: (row.document as unknown as PatternDocument).origin,
      sameAsSent: isDeepStrictEqual(row.document, document),
      newest: newestOf(row),
    },
    next,
  );
  if (decision === "snapshot-and-replace") {
    row.lastVersionNo += 1;
    addVersion(row, "auto", next.now);
    const autoIds = versionsOf(row.id)
      .filter((v) => v.kind === "auto")
      .map((v) => v.id);
    const old = new Set(versionsToPrune(autoIds, next.restoredVersionId));
    store.patternDocumentVersions = store.patternDocumentVersions.filter((v) => !old.has(v.id));
  }
  if (decision !== "unchanged")
    Object.assign(row, {
      title: next.title,
      category: next.category,
      document,
      revision: row.revision + 1,
      updatedAt: next.now.toISOString(),
    });
  return { revision: row.revision, lastVersionNo: row.lastVersionNo, updatedAt: row.updatedAt };
}

/**
 * Creates the in-memory pattern document repository.
 *
 * @param store - Shared fake database.
 * @param options - Id source.
 * @returns A PatternDocumentRepository.
 */
export function createMemoryPatternDocumentRepository(
  store: MemoryStore,
  options: Pick<MemoryOptions, "newId"> = {},
): PatternDocumentRepository {
  const newId = options.newId ?? (() => crypto.randomUUID());
  const shared = sharedHelpers(store, newId);
  const { find, addVersion } = shared;
  return {
    create: (ctx, { document, title, category, sourceVersionId, now }) => {
      const at = now.toISOString();
      const row: PatternDocumentRow = {
        id: newId(),
        ownerId: ctx.userId,
        title,
        category,
        originKind: document.origin.kind,
        sourceVersionId,
        document: asJson(document),
        revision: 1,
        lastVersionNo: 1,
        createdAt: at,
        updatedAt: at,
      };
      store.patternDocuments.push(row);
      addVersion(row, "start", now);
      return Promise.resolve({ ...toListItem(store, row), document: row.document });
    },
    list: (ctx, { q, sourceVersionId, originKind, limit, offset }) => {
      const all = store.patternDocuments
        .filter((d) => d.ownerId === ctx.userId)
        .filter((d) => !q || d.title.toLowerCase().includes(q.toLowerCase()))
        .map((d) => toListItem(store, d))
        .filter((d) => !sourceVersionId || d.sourceVersionId === sourceVersionId)
        .filter((d) => !originKind || d.originKind === originKind)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id));
      return Promise.resolve({ items: all.slice(offset, offset + limit), total: all.length, limit, offset });
    },
    get: (ctx, id) => {
      const row = find(ctx.userId, id);
      return Promise.resolve(row ? { ...toListItem(store, row), document: row.document } : undefined);
    },
    replace: (ctx, id, next) =>
      attempt(() => {
        const row = find(ctx.userId, id);
        return row ? replaceRow(store, shared, row, next) : undefined;
      }),
    remove: (ctx, id) => {
      const row = find(ctx.userId, id);
      if (!row) return Promise.resolve(false);
      store.patternDocuments = store.patternDocuments.filter((d) => d !== row);
      store.patternDocumentVersions = store.patternDocumentVersions.filter((v) => v.documentId !== id);
      return Promise.resolve(true);
    },
    ...versionMethods(store, shared),
  };
}
