/** Pattern documents against local Supabase (`pnpm db:reset`; run with `pnpm --filter @tafsila/api test:db`). */
import { loadDatabaseUrl } from "@tafsila/config";
import { generatePattern } from "@tafsila/engine";
import { fromPatternResult, toPatternResult } from "@tafsila/pattern-document/adapter";
import type { PatternDocument } from "@tafsila/schemas";
import { seedDress, sizeM, squareDocument } from "@tafsila/test-fixtures";
import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { prepareDocument } from "../../domain/pattern-document";
import { authFor } from "../../test-support/memory-app";
import { createPatternDocumentRepository } from "./pattern-document-repository";
import { createWithUser } from "./with-user";

const URL = loadDatabaseUrl() ?? "postgresql://api_app:api_app_local_only@127.0.0.1:54322/postgres";
const withUser = createWithUser(URL);
const repo = createPatternDocumentRepository(withUser);
const trial = authFor("00000000-0000-4000-8000-000000000001");
const other = authFor("00000000-0000-4000-8000-000000000002");
/** A pattern version of the trial user and one of the other user (supabase/seed.sql). */
const TRIAL_VERSION = "00000000-0000-4000-8000-0000000000f1";
const OTHER_VERSION = "00000000-0000-4000-8000-0000000000f3";

const start = new Date("2026-12-29T10:00:00.000Z");
/**
 * The start time plus some minutes.
 *
 * @param minutes - How many.
 * @returns The time.
 */
const at = (minutes: number): Date => new Date(start.getTime() + minutes * 60_000);
/**
 * The square with another title, so states can be told apart.
 *
 * @param title - The title.
 * @returns The document.
 */
const titled = (title: string): PatternDocument => ({ ...squareDocument, title });
/** A document of 1.4 MB takes at least a third of that compressed, so the 100 MB are full before. */
const MOST_FILLERS = 250;
const created: string[] = [];

/**
 * Stores a document for the trial user and remembers it.
 *
 * @param document - The document.
 * @param sourceVersionId - Its pattern version.
 * @returns The stored document.
 */
async function make(document: PatternDocument = squareDocument, sourceVersionId: string | null = null) {
  const stored = await repo.create(trial, { ...prepareDocument(document), sourceVersionId, now: start });
  created.push(stored.id);
  return stored;
}

/**
 * Saves a document.
 *
 * @param id - Document id.
 * @param document - New working copy.
 * @param baseRevision - Revision it is based on.
 * @param minutes - Minutes after the start.
 * @returns The result of the save.
 */
function save(id: string, document: PatternDocument, baseRevision: number, minutes = 0) {
  return repo.replace(trial, id, { ...prepareDocument(document), baseRevision, now: at(minutes) });
}

/**
 * Fills the storage of the trial user with text that does not compress, made inside the database.
 *
 * @returns Ids of the documents to remove again.
 */
async function fillStorage(): Promise<string[]> {
  const ids: string[] = [];
  const filler = sql`
    insert into public.pattern_documents (title, origin_kind, document)
    select 'Filler', 'blank', jsonb_build_object('origin', '{"kind": "blank"}'::jsonb, 'filler', string_agg(md5(random()::text), ''))
    from generate_series(1, 45000)
    returning id`;
  while (ids.length < MOST_FILLERS) {
    const rows = await withUser(trial, (tx) => tx.execute<{ id: string }>(filler)).catch(() => []);
    if (rows.length === 0) return ids;
    ids.push(rows[0]!.id);
    created.push(rows[0]!.id);
  }
  throw new Error("the storage never filled up");
}

afterAll(async () => {
  for (const id of created) await repo.remove(trial, id);
});

describe("pattern documents on local Supabase", () => {
  it("gives an engine document back equal, with an identical export", async () => {
    const result = generatePattern(seedDress, sizeM, {
      sizeLabel: "M",
      easeProfile: "regular",
      fabricWidthMm: 1400,
    });
    expect(result.pieces.length).toBeGreaterThan(3);
    const document = fromPatternResult(result, { title: "Dress", versionId: TRIAL_VERSION });
    const { id } = await make(document, TRIAL_VERSION);
    const read = await repo.get(trial, id);
    expect(read).toMatchObject({
      revision: 1,
      lastVersionNo: 1,
      originKind: "engine",
      sourceVersionId: TRIAL_VERSION,
    });
    const opened = prepareDocument(read?.document).document;
    expect(opened).toEqual(document);
    expect(toPatternResult(opened)).toEqual(toPatternResult(document));
    expect(await save(id, opened, 1)).toMatchObject({ revision: 1 });
  });

  it("opens the seeded drawing and its first version", async () => {
    const id = "00000000-0000-4000-8000-0000000000e1";
    const seeded = await repo.get(trial, id);
    expect(prepareDocument(seeded?.document).title).toBe(seeded?.title);
    const [kept, first] = (await repo.listVersions(trial, id)) ?? [];
    expect([kept?.kind, first?.kind]).toEqual(["manual", "start"]);
    const version = await repo.getVersion(trial, id, first!.id);
    expect(prepareDocument(version?.document).title).toBe("Seed square");
  });

  it("lets a full workshop only make documents smaller, without a snapshot", async () => {
    const big = titled("A".repeat(60));
    const { id } = await make(big);
    const fillers = await fillStorage();
    const code = { code: "PATTERN_DOCUMENT_STORAGE_FULL" };
    const larger = { ...prepareDocument(titled("B".repeat(61))), baseRevision: 1, now: at(20) };
    await expect(
      repo.create(trial, { ...prepareDocument(big), sourceVersionId: null, now: start }),
    ).rejects.toMatchObject(code);
    await expect(repo.replace(trial, id, larger)).rejects.toMatchObject(code);
    await expect(repo.keepVersion(trial, id, { baseRevision: 1, now: at(20) })).rejects.toMatchObject(code);
    expect(await repo.get(trial, id)).toMatchObject({ revision: 1, lastVersionNo: 1 });
    // 2 saves: the state between them is 20 minutes newer than the last version, and there is no room to keep it.
    expect(await save(id, titled("small"), 1, 20)).toMatchObject({ revision: 2, lastVersionNo: 1 });
    expect(await save(id, titled("tiny"), 2, 40)).toMatchObject({ revision: 3, lastVersionNo: 1 });
    const [first] = (await repo.listVersions(trial, id)) ?? [];
    const back = {
      ...prepareDocument(titled("t")),
      baseRevision: 3,
      now: at(41),
      restoredVersionId: first!.id,
    };
    await expect(repo.replace(trial, id, back)).rejects.toMatchObject(code);
    for (const filler of fillers) await repo.remove(trial, filler);
    expect(await repo.replace(trial, id, back)).toMatchObject({ revision: 4, lastVersionNo: 2 });
  }, 60_000);

  it("lets one of two saves on the same revision through", async () => {
    const { id } = await make();
    const results = await Promise.allSettled([save(id, titled("A"), 1), save(id, titled("B"), 1)]);
    expect(results.map((r) => r.status).sort((a, b) => a.localeCompare(b))).toEqual([
      "fulfilled",
      "rejected",
    ]);
    const rejected = results.find((r) => r.status === "rejected");
    expect(rejected?.reason).toMatchObject({ code: "PATTERN_DOCUMENT_CONFLICT" });
    const winner = results[0].status === "fulfilled" ? "A" : "B";
    expect(await repo.get(trial, id)).toMatchObject({ title: winner, revision: 2 });
  });

  it("answers a repeated save with success", async () => {
    const { id } = await make();
    const first = await save(id, titled("A"), 1);
    expect(await save(id, titled("A"), 1, 1)).toEqual(first);
  });

  it("keeps the replaced state after 10 minutes and can restore it", async () => {
    const { id } = await make();
    await save(id, titled("A"), 1, 9);
    expect(await repo.listVersions(trial, id)).toHaveLength(1);
    expect(await save(id, titled("B"), 2, 10)).toMatchObject({ revision: 3, lastVersionNo: 2 });
    const [auto, first] = (await repo.listVersions(trial, id)) ?? [];
    expect(auto).toMatchObject({ versionNo: 2, kind: "auto", createdAt: at(10).toISOString() });
    expect(first).toMatchObject({ versionNo: 1, kind: "start" });
    const kept = await repo.getVersion(trial, id, auto!.id);
    expect(kept?.document.title).toBe("A");
    await repo.replace(trial, id, {
      ...prepareDocument(kept?.document),
      baseRevision: 3,
      now: at(11),
      restoredVersionId: auto!.id,
    });
    expect(await repo.get(trial, id)).toMatchObject({ title: "A", revision: 4, lastVersionNo: 3 });
    const [snapshot] = (await repo.listVersions(trial, id)) ?? [];
    expect((await repo.getVersion(trial, id, snapshot!.id))?.document.title).toBe("B");
  });

  it("rolls everything back when a step after the snapshot fails", async () => {
    const { id } = await make();
    await save(id, titled("A"), 1);
    const broken = createPatternDocumentRepository(withUser, {
      afterSnapshot: () => {
        throw new Error("boom");
      },
    });
    const next = { ...prepareDocument(titled("B")), baseRevision: 2, now: at(60) };
    const failing = broken.replace(trial, id, next);
    await expect(failing).rejects.toThrow("pattern document save failed");
    expect(await repo.get(trial, id)).toMatchObject({ title: "A", revision: 2, lastVersionNo: 1 });
    expect(await repo.listVersions(trial, id)).toHaveLength(1);
  });

  it("keeps the newest 20 automatic versions, the first and the manual ones", async () => {
    const { id } = await make();
    await repo.keepVersion(trial, id, { baseRevision: 1, now: start });
    for (let n = 1; n <= 22; n += 1) await save(id, titled(`T${n}`), n, n * 10);
    const versions = (await repo.listVersions(trial, id)) ?? [];
    expect(versions.filter((v) => v.kind === "auto")).toHaveLength(20);
    expect(versions.filter((v) => v.kind !== "auto").map((v) => v.versionNo)).toEqual([2, 1]);
  });

  it("keeps one manual version per state and never deletes the first", async () => {
    const { id } = await make();
    const kept = await repo.keepVersion(trial, id, { baseRevision: 1, now: at(1) });
    expect(kept).toMatchObject({ versionNo: 2, kind: "manual" });
    expect(await repo.keepVersion(trial, id, { baseRevision: 1, now: at(2) })).toEqual(kept);
    const first = (await repo.listVersions(trial, id))?.at(-1);
    expect(await repo.removeVersion(trial, id, first!.id)).toBe(false);
    expect(await repo.removeVersion(trial, id, kept!.id)).toBe(true);
    await save(id, titled("A"), 1);
    expect(await repo.keepVersion(trial, id, { baseRevision: 2, now: at(3) })).toMatchObject({
      versionNo: 3,
    });
  });

  it("refuses numbers that grow too large in the database, without the document in the error", async () => {
    const [piece] = squareDocument.pieces;
    const node = piece!.nodes[0]!;
    const nodes = Array.from({ length: 10_000 }, (_, i) => ({
      ...node,
      id: `n${i}`,
      at: { x: 1e-300, y: 1e-300 },
    }));
    const huge = { ...squareDocument, pieces: [{ ...piece!, nodes, edges: [], notches: [] }] };
    await expect(make(huge)).rejects.toMatchObject({ code: "PATTERN_DOCUMENT_TOO_LARGE" });
    const { id } = await make();
    await expect(save(id, huge, 1)).rejects.toMatchObject({ code: "PATTERN_DOCUMENT_TOO_LARGE" });
  });

  it("hides documents and versions from another workshop, and refuses its pattern versions", async () => {
    const { id } = await make();
    const [version] = (await repo.listVersions(trial, id)) ?? [];
    const next = { ...prepareDocument(titled("X")), baseRevision: 1, now: start };
    expect(await repo.get(other, id)).toBeUndefined();
    expect(await repo.replace(other, id, next)).toBeUndefined();
    expect(await repo.listVersions(other, id)).toBeUndefined();
    expect(await repo.getVersion(other, id, version!.id)).toBeUndefined();
    expect(await repo.keepVersion(other, id, { baseRevision: 1, now: start })).toBeUndefined();
    expect(await repo.removeVersion(other, id, version!.id)).toBe(false);
    expect(await repo.remove(other, id)).toBe(false);
    await expect(make(squareDocument, OTHER_VERSION)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("lists light rows by title and source, last changed first", async () => {
    const a = await make(titled("DB 100% list a"));
    const b = await make(titled("DB 100% list b"), TRIAL_VERSION);
    await save(a.id, titled("DB 100% list a2"), 1, 30);
    const page = await repo.list(trial, { q: "db 100%", limit: 10, offset: 0 });
    expect(page).toMatchObject({ total: 2, items: [{ id: a.id }, { id: b.id }] });
    expect(page.items[0]).not.toHaveProperty("document");
    const linked = await repo.list(trial, {
      q: "100% list",
      sourceVersionId: TRIAL_VERSION,
      limit: 10,
      offset: 0,
    });
    expect(linked.items.map((d) => d.id)).toEqual([b.id]);
  });

  it("lists the documents of one origin with their number of pieces", async () => {
    const drawn = titled("DB origin a");
    await make(drawn);
    const imported = await make({
      ...drawn,
      title: "DB origin b",
      origin: { kind: "import", fileType: "svg", scale: 1 },
    });
    const page = await repo.list(trial, { q: "DB origin", originKind: "import", limit: 10, offset: 0 });
    expect(page).toMatchObject({
      total: 1,
      items: [{ id: imported.id, originKind: "import", pieceCount: drawn.pieces.length }],
    });
  });
});
