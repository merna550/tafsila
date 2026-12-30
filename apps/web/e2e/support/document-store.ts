/** A small stand-in for /api/pattern-documents in the editor e2e (issue #575): one drawing, its revision and its versions. */
import type { Route } from "@playwright/test";
import { generatePattern } from "@tafsila/engine";
import { fromPatternResult } from "@tafsila/pattern-document/adapter";
import type { PatternDocument, PatternDocumentVersion } from "@tafsila/schemas";
import { seedDress, sizeM } from "@tafsila/test-fixtures";

const DOCUMENT_ID = "00000000-0000-4000-8000-0000000000e1";
const NOW = "2026-12-29T10:00:00.000Z";
const CONFLICT = "PATTERN_DOCUMENT_CONFLICT";

/** A version with its drawing. */
interface StoredVersion extends PatternDocumentVersion {
  /** The drawing. */
  readonly document: PatternDocument;
}

/** What a test can read and change. */
export interface DocumentStore {
  /** The pattern version the drawing is made from; null for one of its own. */
  readonly versionId: string | null;
  /** The title. */
  readonly title: string;
  /** The stored drawing; null until the editor asks for it the first time. */
  document: PatternDocument | null;
  /** Counts the changes. */
  revision: number;
  /** The versions, newest first. */
  versions: StoredVersion[];
  /** While true, saves do not reach the server. */
  isOffline: boolean;
  /** While true, the list of versions cannot be read. */
  isListBroken: boolean;
}

/** The parts of a request that are read. */
interface Call {
  /** The JSON body. */
  readonly body: { readonly document?: PatternDocument; readonly baseRevision?: number };
  /** The version in the path, if any. */
  readonly versionId: string | undefined;
}

/**
 * Starts with no drawing, as before the first visit.
 *
 * @param versionId - The pattern version the drawing is made from.
 * @param title - The design title.
 * @returns The store.
 */
export function createDocumentStore(versionId: string, title: string): DocumentStore {
  return {
    versionId,
    title,
    document: null,
    revision: 1,
    versions: [],
    isOffline: false,
    isListBroken: false,
  };
}

/**
 * Starts with a drawing that has no design, such as an imported one (issue #551).
 *
 * @param document - The drawing.
 * @returns The store.
 */
export function createDrawingStore(document: PatternDocument): DocumentStore {
  const store = { ...createDocumentStore("", document.title), versionId: null, document };
  keep(store, "start");
  return store;
}

/**
 * What the list says about a drawing.
 *
 * @param document - The drawing; none is stored before the first visit.
 * @returns The fields.
 */
function summaryOf(document: PatternDocument | null): object {
  if (!document) return { category: null, originKind: "engine", pieceCount: 0 };
  const { category = null, origin, pieces } = document;
  return { category, originKind: origin.kind, pieceCount: pieces.length };
}

/**
 * The stored document as the API answers it.
 *
 * @param store - The store.
 * @returns The body, with the drawing.
 */
function detail(store: DocumentStore): object {
  const { document } = store;
  const title = document?.title ?? store.title;
  return {
    id: DOCUMENT_ID,
    title,
    ...summaryOf(document),
    sourceVersionId: store.versionId,
    revision: store.revision,
    lastVersionNo: store.versions[0]?.versionNo ?? 1,
    createdAt: NOW,
    updatedAt: NOW,
    document,
  };
}

/**
 * Keeps the stored drawing as a version.
 *
 * @param store - The store.
 * @param kind - Why.
 * @returns The version.
 */
function keep(store: DocumentStore, kind: StoredVersion["kind"]): StoredVersion {
  const versionNo = (store.versions[0]?.versionNo ?? 0) + 1;
  const id = `00000000-0000-4000-8000-0000000001${String(versionNo).padStart(2, "0")}`;
  const version = { id, versionNo, kind, createdAt: NOW, document: store.document! };
  store.versions.unshift(version);
  return version;
}

/**
 * Replaces the drawing.
 *
 * @param store - The store.
 * @param document - The new drawing.
 * @returns The body of the answer.
 */
function replace(store: DocumentStore, document: PatternDocument): object {
  store.document = document;
  store.revision += 1;
  return detail(store);
}

/** The routes, by method and path without the ids. */
const ROUTES: Readonly<Record<string, (store: DocumentStore, call: Call) => object | undefined>> = {
  "GET /": (store) => {
    const items = store.document ? [detail(store)] : [];
    return { items, total: items.length, limit: 1, offset: 0 };
  },
  "POST /": (store, { body }) => {
    const { title, versionId } = store;
    store.document =
      body.document ??
      fromPatternResult(generatePattern(seedDress, sizeM), {
        title,
        versionId: versionId!,
      });
    keep(store, "start");
    return detail(store);
  },
  "GET /id": detail,
  "DELETE /id": (store) => {
    store.document = null;
    return undefined;
  },
  "PUT /id": (store, { body }) => replace(store, body.document!),
  "GET /id/versions": (store) => ({ items: store.versions }),
  "POST /id/versions": (store) => keep(store, "manual"),
  "DELETE /id/versions/id": (store, { versionId }) => {
    store.versions = store.versions.filter((version) => version.id !== versionId);
    return undefined;
  },
  "POST /id/versions/id/restore": (store, { versionId }) => {
    const { document } = store.versions.find((version) => version.id === versionId)!;
    keep(store, "auto");
    return replace(store, document);
  },
};

/**
 * Answers one request. A call based on an old revision is refused, unless it sends what is already stored.
 *
 * @param store - The store; two pages may share it.
 * @param route - The request.
 * @returns When it is answered.
 */
export async function answerDocuments(store: DocumentStore, route: Route): Promise<void> {
  const request = route.request();
  const [, , , ...path] = new URL(request.url()).pathname.split("/");
  const shape = path.map((part) => (/^[0-9a-f-]{36}$/.test(part) ? "id" : part)).join("/");
  if (store.isOffline && request.method() === "PUT") return route.abort();
  if (store.isListBroken && shape === "id/versions") return route.fulfill({ status: 500, json: {} });
  const body = (request.postDataJSON() ?? {}) as Call["body"];
  const isSame = JSON.stringify(body.document) === JSON.stringify(store.document);
  if ((body.baseRevision ?? store.revision) !== store.revision && !isSame)
    return route.fulfill({
      status: 409,
      json: { code: CONFLICT, message_ar: CONFLICT, message_en: CONFLICT, request_id: "e2e" },
    });
  const json = ROUTES[`${request.method()} /${shape}`]!(store, { body, versionId: path[2] });
  return json ? route.fulfill({ json }) : route.fulfill({ status: 204 });
}
