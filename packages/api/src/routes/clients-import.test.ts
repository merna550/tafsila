import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

/** Loose shape of the JSON bodies these tests read. */
interface Json {
  code?: string;
  details?: { maxClients: number; current: number; requested: number };
  total?: number;
  items?: { name: string; phone: string | null }[];
  rows?: { index: number; status: string; phone: string | null; clientId: string | null }[];
  createdCount?: number;
  skippedCount?: number;
  remaining?: number | null;
}

let api: MemoryApp;
beforeEach(async () => {
  api = await createMemoryApp();
});

/**
 * Reads the JSON body of a response.
 *
 * @param res - The response.
 * @returns The parsed body.
 */
async function body(res: Response): Promise<Json> {
  return (await res.json()) as Json;
}

/**
 * Posts an import.
 *
 * @param userId - The caller.
 * @param clients - Rows.
 * @param dryRun - Dry run flag.
 * @returns The response.
 */
function importRows(userId: string, clients: unknown[], dryRun = false): Promise<Response> {
  return api.call(userId, "POST", "/clients/import", { clients, dryRun });
}

/**
 * Creates `n` clients with distinct phones for a user.
 *
 * @param userId - The owner.
 * @param n - How many.
 */
async function seed(userId: string, n: number): Promise<void> {
  for (let i = 0; i < n; i += 1) {
    const res = await api.call(userId, "POST", "/clients", { name: `c${i}`, phone: `0101000000${i}` });
    expect(res.status).toBe(201);
  }
}

describe("POST /clients/import", () => {
  const rows = [
    { name: "منى", phone: "010 1234 5678" },
    { name: "سلمى", phone: "01112345678", area: "المعادي" },
    { name: "هبة", phone: "+20 10 0000 0011" },
  ];

  it("dry run reports new and taken rows and writes nothing; the real run creates them", async () => {
    await api.call(USER_A, "POST", "/clients", { name: "هبة قديمة", phone: "01000000011" });
    const dry = await body(await importRows(USER_A, rows, true));
    expect(dry.rows?.map((r) => r.status)).toEqual(["new", "new", "phone_taken"]);
    expect(dry.createdCount).toBe(0);
    expect(dry.skippedCount).toBe(1);
    expect(dry.remaining).toBe(9);
    expect((await body(await api.call(USER_A, "GET", "/clients"))).total).toBe(1);

    const real = await body(await importRows(USER_A, rows));
    expect(real.createdCount).toBe(2);
    expect(real.rows?.[0]).toMatchObject({ status: "created", phone: "+201012345678" });
    expect(real.rows?.[0]?.clientId).toBeTruthy();
    const list = await body(await api.call(USER_A, "GET", "/clients"));
    expect(list.items?.map((c) => c.phone).sort()).toEqual([
      "+201000000011",
      "+201012345678",
      "+201112345678",
    ]);
  });

  it("marks a repeated number and a bad number", async () => {
    const res = await body(
      await importRows(USER_A, [
        { name: "a", phone: "01012345678" },
        { name: "b", phone: "+20 101 234 5678" },
        { name: "c", phone: "123" },
      ]),
    );
    expect(res.rows?.map((r) => r.status)).toEqual(["created", "duplicate_in_file", "invalid_phone"]);
    expect(res.rows?.[2]?.phone).toBeNull();
    expect(res.skippedCount).toBe(2);
  });

  it("over the plan limit: the dry run shows the room, the real run answers 409 and creates nothing", async () => {
    const limited = await createMemoryApp({
      planLimits: { limits: () => Promise.resolve({ maxClients: 10, chatPerDesign: 10 }) },
    });
    api = limited;
    await seed(USER_A, 8);
    const dry = await body(await importRows(USER_A, rows, true));
    expect(dry.remaining).toBe(2);
    const res = await importRows(USER_A, rows);
    expect(res.status).toBe(409);
    const err = await body(res);
    expect(err.code).toBe("CLIENT_LIMIT_REACHED");
    expect(err.details).toMatchObject({ maxClients: 10, current: 8, requested: 3 });
    expect((await body(await api.call(USER_A, "GET", "/clients"))).total).toBe(8);
    const ok = await body(await importRows(USER_A, rows.slice(0, 2)));
    expect(ok).toMatchObject({ createdCount: 2, remaining: 0 });
  });

  it("reports remaining null on an unlimited plan", async () => {
    api = await createMemoryApp({
      planLimits: { limits: () => Promise.resolve({ maxClients: null, chatPerDesign: 10 }) },
    });
    expect((await body(await importRows(USER_A, rows, true))).remaining).toBeNull();
  });

  it("is per workshop: another user's number is free to import", async () => {
    await api.call(USER_A, "POST", "/clients", { name: "a", phone: "01012345678" });
    const res = await body(await importRows(USER_B, [{ name: "b", phone: "01012345678" }]));
    expect(res.rows?.[0]?.status).toBe("created");
  });

  it("answers 401 without a token and 400 for 0 or 501 rows", async () => {
    const anon = await api.call(undefined, "POST", "/clients/import", { clients: rows });
    expect(anon.status).toBe(401);
    expect((await importRows(USER_A, [])).status).toBe(400);
    const many = Array.from({ length: 501 }, (_, i) => ({ name: `n${i}`, phone: "01012345678" }));
    expect((await importRows(USER_A, many)).status).toBe(400);
  });
});
