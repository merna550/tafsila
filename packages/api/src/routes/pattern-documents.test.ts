import { toPatternResult } from "@tafsila/pattern-document/adapter";
import type {
  PatternDocument,
  PatternDocumentDetail,
  PatternDocumentVersion,
  PatternResult,
} from "@tafsila/schemas";
import { seedDress, sizeM, squareDocument } from "@tafsila/test-fixtures";
import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";
import { CREATIONS_PER_MINUTE, MAX_DOCUMENT_BYTES, SAVES_PER_MINUTE } from "./pattern-documents";

const BASE = "/pattern-documents";
const MISSING = "00000000-0000-4000-8000-0000000000ee";
let api: MemoryApp;
beforeEach(async () => {
  api = await createMemoryApp();
});

/** A document as the API returns it, with its real type. */
type Detail = Omit<PatternDocumentDetail, "document"> & { document: PatternDocument };
/** The error body these tests read. */
interface ErrorBody {
  code: string;
  details?: { fields?: Record<string, string> };
}

/**
 * The square with another title, so states can be told apart.
 *
 * @param title - The title.
 * @returns The document.
 */
const titled = (title: string): PatternDocument => ({ ...squareDocument, title });

/**
 * The square as a release before #552 stored it: no lines, no guides, one layer.
 *
 * @param title - The title.
 * @returns The document in format version 1.
 */
function versionOne(title: string) {
  const { format, unit, sizeLabel, origin, settings, variables, references, pieces, layers } = titled(title);
  const old = { format, unit, title, sizeLabel, origin, settings, variables, references, pieces };
  return { ...old, schemaVersion: 1, layers: layers.slice(0, 1) };
}

/**
 * Calls the API as user A, checks the status and returns the body.
 *
 * @param status - Expected status.
 * @param method - HTTP method.
 * @param path - Path under /api.
 * @param payload - JSON body.
 * @returns The parsed body.
 */
async function ok<T>(status: number, method: string, path: string, payload?: unknown): Promise<T> {
  const res = await api.call(USER_A, method, path, payload);
  expect(res.status).toBe(status);
  return (await res.json()) as T;
}

/**
 * Calls the API as user A and returns the status and code of the refusal.
 *
 * @param method - HTTP method.
 * @param path - Path under /api.
 * @param payload - JSON body.
 * @returns Status and code.
 */
async function refused(method: string, path: string, payload?: unknown): Promise<[number, string]> {
  const res = await api.call(USER_A, method, path, payload);
  return [res.status, ((await res.json()) as ErrorBody).code];
}

/**
 * Stores a document for user A.
 *
 * @param document - The document.
 * @returns The stored document.
 */
const make = (document: unknown = squareDocument) => ok<Detail>(201, "POST", BASE, { document });

/**
 * Lists the versions of a document of user A.
 *
 * @param id - Document id.
 * @returns The versions.
 */
const versionsOf = async (id: string) =>
  (await ok<{ items: PatternDocumentVersion[] }>(200, "GET", `${BASE}/${id}/versions`)).items;

/**
 * Saves a dress version for user A.
 *
 * @returns Ids of the design and the version.
 */
async function savedDress(): Promise<{ designId: string; versionId: string }> {
  const design = await ok<{ id: string }>(201, "POST", "/designs", { category: "dress", title: "Dress" });
  const set = await ok<{ id: string }>(201, "POST", "/measurements", {
    label: "M",
    sizeLabel: "M",
    measurements: sizeM,
  });
  const saved = await ok<{ version: { id: string } }>(201, "POST", `/designs/${design.id}/versions`, {
    spec: seedDress,
    measurementSetId: set.id,
    easeProfile: "regular",
    options: { fabricWidthMm: 1400 },
  });
  return { designId: design.id, versionId: saved.version.id };
}

describe("making a pattern document", () => {
  it("turns a saved version into a document that exports the same pieces", async () => {
    const { designId, versionId } = await savedDress();
    const made = await ok<Detail>(201, "POST", BASE, { versionId });
    expect(made).toMatchObject({
      title: "Dress",
      category: "dress",
      originKind: "engine",
      sourceVersionId: versionId,
      revision: 1,
      lastVersionNo: 1,
    });
    expect(made.document.origin).toMatchObject({ kind: "engine", versionId, detached: false });
    const read = await ok<Detail>(200, "GET", `${BASE}/${made.id}`);
    expect(read).toEqual(made);
    const { pattern } = await ok<{ pattern: PatternResult }>(200, "GET", `/versions/${versionId}`);
    const exported = toPatternResult(read.document);
    expect(exported.validation.status).not.toBe("fail");
    expect(exported.pieces.map((p) => [p.id, p.edges.length, p.notches.length])).toEqual(
      pattern.pieces.map((p) => [p.id, p.edges.length, p.notches.length]),
    );
    exported.pieces.forEach((piece, i) => {
      expect(piece.bbox.widthMm).toBeCloseTo(pattern.pieces[i]!.bbox.widthMm, 6);
      expect(piece.bbox.heightMm).toBeCloseTo(pattern.pieces[i]!.bbox.heightMm, 6);
    });
    expect((await api.call(USER_A, "DELETE", `/designs/${designId}`)).status).toBe(204);
    expect(await ok(200, "GET", `${BASE}/${made.id}`)).toMatchObject({ sourceVersionId: null });
  });

  it("accepts an engine document only as a copy with the same origin", async () => {
    const { versionId } = await savedDress();
    const made = await ok<Detail>(201, "POST", BASE, { versionId });
    const origin = { ...made.document.origin, detached: true };
    const copy = { ...made.document, title: "Copy", origin };
    expect(await refused("POST", BASE, { document: copy })).toEqual([422, "PATTERN_DOCUMENT_ORIGIN_LOCKED"]);
    const copied = await ok<Detail>(201, "POST", BASE, { document: copy, copyOf: made.id });
    expect(copied).toMatchObject({ title: "Copy", sourceVersionId: versionId, revision: 1 });
    const blank = { ...copy, origin: { kind: "blank" } };
    expect(await refused("POST", BASE, { document: blank, copyOf: made.id })).toEqual([
      422,
      "PATTERN_DOCUMENT_ORIGIN_LOCKED",
    ]);
  });

  it("answers 422 PATTERN_INVALID and stores nothing when the engine refuses the version now", async () => {
    const { versionId } = await savedDress();
    api.store.versions = api.store.versions.map((v) => ({
      ...v,
      spec: {
        ...seedDress,
        bodice: { ...seedDress.bodice!, waistSeam: false },
        skirt: { type: "gathered", length: "knee" },
      },
    }));
    expect(await refused("POST", BASE, { versionId })).toEqual([422, "PATTERN_INVALID"]);
    expect(api.store.patternDocuments).toHaveLength(0);
  });

  it("refuses broken, newer and too large documents", async () => {
    const [piece] = squareDocument.pieces;
    const twice = { ...piece!, nodes: [...piece!.nodes, piece!.nodes[0]!] };
    const res = await api.call(USER_A, "POST", BASE, { document: { ...squareDocument, pieces: [twice] } });
    expect(res.status).toBe(422);
    const error = (await res.json()) as ErrorBody;
    expect(error.code).toBe("PATTERN_DOCUMENT_INVALID");
    expect(error.details?.fields).toEqual({ "pieces.0.nodes": "DUPLICATE_NODE_ID" });
    expect(await refused("POST", BASE, { document: { ...squareDocument, schemaVersion: 3 } })).toEqual([
      409,
      "PATTERN_DOCUMENT_TOO_NEW",
    ]);
    expect(await refused("POST", BASE, { document: { a: 1 } })).toEqual([400, "VALIDATION_FAILED"]);
    const room = MAX_DOCUMENT_BYTES - Buffer.byteLength(JSON.stringify({ document: titled("") }));
    expect(await refused("POST", BASE, { document: titled("x".repeat(room)) })).toEqual([
      422,
      "PATTERN_DOCUMENT_INVALID",
    ]);
    expect(await refused("POST", BASE, { document: titled("x".repeat(room + 1)) })).toEqual([
      413,
      "PATTERN_DOCUMENT_TOO_LARGE",
    ]);
  });
});

describe("saving a pattern document", () => {
  it("saves once per revision, answers a repeat with success and refuses the other tab", async () => {
    const { id } = await make();
    const path = `${BASE}/${id}`;
    const saved = await ok(200, "PUT", path, { document: titled("A"), baseRevision: 1 });
    expect(saved).toMatchObject({ revision: 2, lastVersionNo: 1 });
    expect(await ok(200, "PUT", path, { document: titled("A"), baseRevision: 1 })).toEqual(saved);
    expect(await refused("PUT", path, { document: titled("B"), baseRevision: 1 })).toEqual([
      409,
      "PATTERN_DOCUMENT_CONFLICT",
    ]);
    expect(await ok(200, "GET", path)).toMatchObject({ title: "A", revision: 2 });
  });

  it("refuses a save that changes the origin", async () => {
    const { id } = await make();
    const origin = { kind: "import", fileType: "svg", scale: 1 };
    const next = { document: { ...squareDocument, origin }, baseRevision: 1 };
    expect(await refused("PUT", `${BASE}/${id}`, next)).toEqual([422, "PATTERN_DOCUMENT_ORIGIN_LOCKED"]);
  });

  it("limits creations and saves per minute", async () => {
    const { id } = await make();
    for (let n = 1; n < CREATIONS_PER_MINUTE; n += 1) await make();
    expect(await refused("POST", BASE, { document: squareDocument })).toEqual([429, "RATE_LIMITED"]);
    const save = { document: squareDocument, baseRevision: 1 };
    for (let n = 0; n < SAVES_PER_MINUTE; n += 1) await ok(200, "PUT", `${BASE}/${id}`, save);
    expect(await refused("PUT", `${BASE}/${id}`, save)).toEqual([429, "RATE_LIMITED"]);
    expect(await refused("POST", `${BASE}/${id}/versions`, { baseRevision: 1 })).toEqual([
      429,
      "RATE_LIMITED",
    ]);
  });
});

describe("listing and deleting pattern documents", () => {
  it("lists light rows by title and deletes a document with its versions", async () => {
    const { id } = await make(titled("Blue shirt"));
    await make(titled("Skirt"));
    const page = await ok<{ total: number; items: object[] }>(200, "GET", `${BASE}?q=shirt`);
    expect(page).toMatchObject({
      total: 1,
      items: [{ id, title: "Blue shirt", originKind: "blank", pieceCount: 1 }],
    });
    expect(page.items[0]).not.toHaveProperty("document");
    expect((await api.call(USER_A, "DELETE", `${BASE}/${id}`)).status).toBe(204);
    expect(await refused("GET", `${BASE}/${id}`)).toEqual([404, "NOT_FOUND"]);
    expect(api.store.patternDocumentVersions.filter((v) => v.documentId === id)).toHaveLength(0);
  });
});

describe("versions of a pattern document", () => {
  it("keeps, reads, restores and deletes versions", async () => {
    const { id } = await make(titled("first"));
    const path = `${BASE}/${id}/versions`;
    const kept = await ok<PatternDocumentVersion>(201, "POST", path, { baseRevision: 1 });
    expect(kept).toMatchObject({ versionNo: 2, kind: "manual" });
    expect(await ok(201, "POST", path, { baseRevision: 1 })).toEqual(kept);
    await ok(200, "PUT", `${BASE}/${id}`, { document: titled("second"), baseRevision: 1 });
    expect(await refused("POST", path, { baseRevision: 1 })).toEqual([409, "PATTERN_DOCUMENT_CONFLICT"]);
    expect(await ok(200, "GET", `${path}/${kept.id}`)).toMatchObject({ document: { title: "first" } });
    const restore = `${path}/${kept.id}/restore`;
    expect(await refused("POST", restore, { baseRevision: 1 })).toEqual([409, "PATTERN_DOCUMENT_CONFLICT"]);
    expect(await ok(200, "POST", restore, { baseRevision: 2 })).toMatchObject({
      title: "first",
      revision: 3,
      document: { title: "first" },
    });
    expect((await versionsOf(id)).map((v) => v.kind)).toEqual(["auto", "manual", "start"]);
    expect((await api.call(USER_A, "DELETE", `${path}/${kept.id}`)).status).toBe(204);
    expect(await refused("DELETE", `${path}/${kept.id}`)).toEqual([404, "NOT_FOUND"]);
    const start = (await versionsOf(id)).at(-1)!;
    expect(await refused("DELETE", `${path}/${start.id}`)).toEqual([409, "PATTERN_DOCUMENT_START_LOCKED"]);
  });

  it("upgrades a document stored in format version 1 when it is read, saved and restored", async () => {
    const { id } = await make(titled("old"));
    const old = versionOne("old");
    const { patternDocuments, patternDocumentVersions } = api.store;
    patternDocuments[0] = { ...patternDocuments[0]!, document: old };
    patternDocumentVersions[0] = { ...patternDocumentVersions[0]!, document: old };
    const read = await ok<Detail>(200, "GET", `${BASE}/${id}`);
    expect(read.document).toMatchObject({ schemaVersion: 2, lines: [], guides: [] });
    expect(read.document.pieces).toEqual(squareDocument.pieces);
    expect(read.document.layers.map((l) => l.kind)).toEqual(["pieces", "construction"]);
    const guides = [{ id: "g1", axis: "x" as const, atMm: 200 }];
    await ok(200, "PUT", `${BASE}/${id}`, { document: { ...read.document, guides }, baseRevision: 1 });
    expect(api.store.patternDocuments[0]!.document).toMatchObject({ schemaVersion: 2, guides });
    const [first] = (await versionsOf(id)).slice(-1);
    const restore = `${BASE}/${id}/versions/${first!.id}/restore`;
    expect((await api.call(USER_B, "POST", restore, { baseRevision: 2 })).status).toBe(404);
    expect((await api.call(USER_B, "GET", `${BASE}/${id}`)).status).toBe(404);
    const restored = await ok<Detail>(200, "POST", restore, { baseRevision: 2 });
    expect(restored.document).toEqual(read.document);
  });

  it("still accepts a save in format version 1 from a page opened before the release", async () => {
    const { id } = await make();
    const document = versionOne("late");
    await ok(200, "PUT", `${BASE}/${id}`, { document, baseRevision: 1 });
    expect(await ok(200, "GET", `${BASE}/${id}`)).toMatchObject({
      document: { schemaVersion: 2, lines: [] },
    });
  });

  it("refuses the 51st manual version", async () => {
    const { id } = await make();
    const row = api.store.patternDocumentVersions[0]!;
    for (let n = 2; n <= 51; n += 1)
      api.store.patternDocumentVersions.push({
        ...row,
        id: crypto.randomUUID(),
        versionNo: n,
        kind: "manual",
        document: titled(`v${n}`),
      });
    expect(await refused("POST", `${BASE}/${id}/versions`, { baseRevision: 1 })).toEqual([
      409,
      "PATTERN_DOCUMENT_VERSION_LIMIT",
    ]);
  });
});

describe("access to pattern documents", () => {
  /**
   * Every route that addresses one document, with a valid body.
   *
   * @param id - Document id.
   * @param versionId - Version id.
   * @returns Method, path and body of each.
   */
  const routes = (id: string, versionId: string): [string, string, unknown?][] => [
    ["GET", `${BASE}/${id}`],
    ["PUT", `${BASE}/${id}`, { document: titled("X"), baseRevision: 1 }],
    ["DELETE", `${BASE}/${id}`],
    ["GET", `${BASE}/${id}/versions`],
    ["POST", `${BASE}/${id}/versions`, { baseRevision: 1 }],
    ["GET", `${BASE}/${id}/versions/${versionId}`],
    ["DELETE", `${BASE}/${id}/versions/${versionId}`],
    ["POST", `${BASE}/${id}/versions/${versionId}/restore`, { baseRevision: 1 }],
  ];

  it("answers 401 without a token on every route", async () => {
    const all = [...routes(MISSING, MISSING), ["GET", BASE], ["POST", BASE, { versionId: MISSING }]] as const;
    for (const [method, path, payload] of all)
      expect((await api.call(undefined, method, path, payload)).status).toBe(401);
  });

  it("answers 404 to another workshop on every route and changes nothing", async () => {
    const { versionId: patternVersion } = await savedDress();
    const { id } = await make();
    const own = (await (await api.call(USER_B, "POST", BASE, { document: squareDocument })).json()) as Detail;
    const [version] = await versionsOf(id);
    const calls = [
      ...routes(id, version!.id),
      // Her own document with a version of the other one.
      ["GET", `${BASE}/${own.id}/versions/${version!.id}`],
      ["DELETE", `${BASE}/${own.id}/versions/${version!.id}`],
      ["POST", `${BASE}/${own.id}/versions/${version!.id}/restore`, { baseRevision: 1 }],
      ["POST", BASE, { versionId: patternVersion }],
      ["POST", BASE, { document: squareDocument, copyOf: id }],
    ] as const;
    for (const [method, path, payload] of calls) {
      const res = await api.call(USER_B, method, path, payload);
      expect([method, path, res.status]).toEqual([method, path, 404]);
    }
    const list: unknown = await (await api.call(USER_B, "GET", BASE)).json();
    expect(list).toMatchObject({ total: 1, items: [{ id: own.id }] });
    expect(await ok(200, "GET", `${BASE}/${id}`)).toMatchObject({ title: "Square", revision: 1 });
  });

  it("removes the documents with the account", async () => {
    await make();
    await api.deletion.accountDeleter.deleteUser(USER_A);
    expect([api.store.patternDocuments, api.store.patternDocumentVersions]).toEqual([[], []]);
  });
});
