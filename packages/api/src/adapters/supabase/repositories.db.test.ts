/** Adapter tests against local Supabase (`pnpm db:start`, `pnpm db:reset`); run with `pnpm --filter @tafsila/api test:db`. */
import { seedDress, sizeM } from "@tafsila/test-fixtures";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { loadDatabaseUrl } from "@tafsila/config";
import type { AuthContext } from "../../ports/token-verifier";
import { createAdminRepository } from "./admin-repository";
import { createClientRepository } from "./client-repository";
import { eq } from "drizzle-orm";
import { createDesignRepository } from "./design-repository";
import { createPatternVersionRepository } from "./pattern-version-repository";
import { patternVersions } from "./schema";
import { createSizeChartRepository } from "./size-chart-repository";
import { createWithApiRole, createWithUser } from "./with-user";
import { createMeasurementSetRepository } from "./measurement-set-repository";

const URL = loadDatabaseUrl() ?? "postgresql://api_app:api_app_local_only@127.0.0.1:54322/postgres";
const TRIAL = "00000000-0000-4000-8000-000000000001";
const PRO = "00000000-0000-4000-8000-000000000002";

/**
 * Builds a verified-looking context for a seed user.
 *
 * @param userId - Seed user id.
 * @returns The context.
 */
const ctxOf = (userId: string): AuthContext => ({
  userId,
  role: "user",
  claims: { sub: userId, role: "authenticated" },
});

const withUser = createWithUser(URL);
const clients = createClientRepository(withUser);
const sets = createMeasurementSetRepository(withUser);
const designs = createDesignRepository(withUser);
const ADMIN = "00000000-0000-4000-8000-000000000004";
const trial = ctxOf(TRIAL);
const admin = { ...ctxOf(ADMIN), role: "admin" as const };
const adminRepo = createAdminRepository(createWithApiRole(URL));
const charts = createSizeChartRepository(withUser);
const pro = ctxOf(PRO);
const raw = postgres(URL, { prepare: false });
const created: { clients: string[] } = { clients: [] };

afterAll(async () => {
  for (const id of created.clients) await clients.remove(trial, id);
  await raw.end();
});

describe("clients repository on local Supabase", () => {
  it("creates, reads, updates and deletes the caller's own client", async () => {
    const c = await clients.create(trial, { name: "DB test client", notes: "n" });
    created.clients.push(c.id);
    expect(await clients.get(trial, c.id)).toMatchObject({ name: "DB test client" });
    expect(await clients.update(trial, c.id, { name: "Renamed" })).toMatchObject({
      name: "Renamed",
      notes: "n",
    });
    expect(await clients.remove(trial, c.id)).toBe(true);
    expect(await clients.get(trial, c.id)).toBeUndefined();
  });

  it("shows another user nothing, and their update and delete touch 0 rows", async () => {
    const c = await clients.create(trial, { name: "Private client" });
    created.clients.push(c.id);
    expect(await clients.get(pro, c.id)).toBeUndefined();
    expect((await clients.list(pro, { limit: 100, offset: 0 })).items.some((x) => x.id === c.id)).toBe(false);
    expect(await clients.update(pro, c.id, { name: "hacked" })).toBeUndefined();
    expect(await clients.remove(pro, c.id)).toBe(false);
    expect(await clients.get(trial, c.id)).toMatchObject({ name: "Private client" });
  });

  it("ignores a forged owner in the input: the owner is always the caller", async () => {
    const forged = { name: "Forged", ownerId: PRO } as unknown as { name: string };
    const c = await clients.create(trial, forged);
    created.clients.push(c.id);
    expect(await clients.get(pro, c.id)).toBeUndefined();
    expect(await clients.get(trial, c.id)).toBeDefined();
  });

  it("matches % and _ literally in the name search and pages with a total", async () => {
    const c = await clients.create(trial, { name: "100%_sure" });
    created.clients.push(c.id);
    expect((await clients.list(trial, { q: "100%_", limit: 20, offset: 0 })).items.map((x) => x.id)).toEqual([
      c.id,
    ]);
    expect((await clients.list(trial, { q: "%", limit: 20, offset: 0 })).total).toBe(1);
    const page = await clients.list(trial, { limit: 1, offset: 0 });
    expect(page.items).toHaveLength(1);
    expect(page.total).toBeGreaterThan(1);
  });
});

describe("client summary on local Supabase", () => {
  it("counts the caller's sets and reports the newest one on get, list and update", async () => {
    const c = await clients.create(trial, { name: "Summary client" });
    created.clients.push(c.id);
    expect(c.summary).toEqual({
      measurementSetCount: 0,
      latestSizeLabel: null,
      lastMeasurementAt: null,
      ordersCount: 0,
      lastOrder: null,
      balancePiastres: 0,
      overdue: false,
    });
    await sets.create(trial, { clientId: c.id, label: "old", sizeLabel: "S", measurements: sizeM });
    const newest = await sets.create(trial, {
      clientId: c.id,
      label: "new",
      sizeLabel: "M",
      measurements: sizeM,
    });
    const expected = {
      ordersCount: 0,
      lastOrder: null,
      balancePiastres: 0,
      overdue: false,
      measurementSetCount: 2,
      latestSizeLabel: "M",
      lastMeasurementAt: newest.createdAt,
    };
    expect((await clients.get(trial, c.id))?.summary).toEqual(expected);
    expect((await clients.update(trial, c.id, { notes: "x" }))?.summary).toEqual(expected);
    const listed = (await clients.list(trial, { q: "Summary client", limit: 20, offset: 0 })).items[0];
    expect(listed?.summary).toEqual(expected);
  });
});

describe("measurement sets repository on local Supabase", () => {
  it("rejects another user's client through the composite foreign key", async () => {
    const theirs = (await clients.list(pro, { limit: 1, offset: 0 })).items[0];
    expect(theirs).toBeDefined();
    await expect(
      sets.create(trial, { clientId: theirs?.id, label: "x", measurements: sizeM }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("stores, reads, replaces and deletes a set, and cascades when the client is deleted", async () => {
    const c = await clients.create(trial, { name: "Cascade client" });
    const s = await sets.create(trial, { clientId: c.id, label: "L", sizeLabel: "M", measurements: sizeM });
    expect(await sets.get(trial, s.id)).toMatchObject({ label: "L", clientId: c.id });
    expect(await sets.get(pro, s.id)).toBeUndefined();
    expect(await sets.update(pro, s.id, { label: "x", measurements: sizeM })).toBeUndefined();
    expect(await sets.update(trial, s.id, { label: "L2", measurements: sizeM })).toMatchObject({
      label: "L2",
    });
    expect((await sets.list(trial, { clientId: c.id, limit: 20, offset: 0 })).total).toBe(1);
    await clients.remove(trial, c.id);
    expect(await sets.get(trial, s.id)).toBeUndefined();
  });
});

describe("admin repository on local Supabase", () => {
  it("refuses a user who is not an admin in the database, however the token reads", async () => {
    await expect(adminRepo.stats(TRIAL)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(adminRepo.list(TRIAL, { limit: 10, offset: 0 })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(adminRepo.get(TRIAL, PRO)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("lists seed users with their e-mail and a client count, and reads one", async () => {
    const page = await adminRepo.list(ADMIN, { q: "pro@tafsila", limit: 10, offset: 0 });
    expect(page.items.map((u) => u.email)).toEqual(["pro@tafsila.test"]);
    expect(page.total).toBe(1);
    expect(await adminRepo.get(ADMIN, PRO)).toMatchObject({ id: PRO, role: "user" });
    expect((await adminRepo.stats(ADMIN)).users).toBeGreaterThanOrEqual(4);
  });
});

describe("size chart admin write on local Supabase", () => {
  it("lets only an admin replace the default chart, writes an audit row, and can be restored", async () => {
    const original = await charts.getDefaultRecord(admin);
    expect(original).toBeDefined();
    if (!original) return;
    await expect(charts.replaceDefault(trial, { sizes: original.sizes })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    const saved = await charts.replaceDefault(admin, { name: "DB test chart", sizes: original.sizes });
    expect(saved).toMatchObject({ name: "DB test chart", updatedBy: ADMIN });
    expect((await charts.getDefault(trial))?.name).toBe("DB test chart");
    await charts.replaceDefault(admin, { name: original.name, sizes: original.sizes });
    expect((await charts.getDefault(trial))?.name).toBe(original.name);
  });
});

describe("withUser and the api_app role", () => {
  it("rejects invalid claims", async () => {
    await expect(
      withUser({ userId: "x", role: "user", claims: {} }, () => Promise.resolve(1)),
    ).rejects.toThrow();
  });

  it("a raw connection without withUser gets permission denied", async () => {
    await expect(raw`select * from public.clients`).rejects.toMatchObject({ code: "42501" });
  });
});

describe("designs repository on local Supabase", () => {
  const SEED_DESIGN = "00000000-0000-4000-8000-0000000000d1";
  const SEED_CLIENT = "00000000-0000-4000-8000-0000000000a1";

  it("lists the seed design with its summary and resolves the client name through set and client", async () => {
    const page = await designs.list(trial, { clientId: SEED_CLIENT, limit: 20, offset: 0 });
    expect(page.items.find((d) => d.id === SEED_DESIGN)?.summary).toMatchObject({
      versionCount: 2,
      currentStatus: "pass",
      clientName: "Client M",
    });
    expect((await designs.get(trial, SEED_DESIGN))?.currentVersion?.versionNo).toBe(2);
  });

  it("never shows another user's designs, and their rename and delete touch 0 rows", async () => {
    expect((await designs.list(pro, { limit: 100, offset: 0 })).items.some((d) => d.id === SEED_DESIGN)).toBe(
      false,
    );
    expect(await designs.get(pro, SEED_DESIGN)).toBeUndefined();
    expect(await designs.rename(pro, SEED_DESIGN, "hacked")).toBeUndefined();
    expect(await designs.remove(pro, SEED_DESIGN)).toBe(false);
  });

  it("matches % literally in the title search, renames and deletes the versions with the design", async () => {
    const d = await designs.create(trial, { category: "skirt", title: "50%_off" });
    expect((await designs.list(trial, { q: "50%_", limit: 20, offset: 0 })).items.map((x) => x.id)).toEqual([
      d.id,
    ]);
    const renamed = await designs.rename(trial, d.id, "Renamed");
    expect(renamed?.title).toBe("Renamed");
    expect(await designs.remove(trial, d.id)).toBe(true);
    expect(await designs.get(trial, d.id)).toBeUndefined();
  });

  it("deletes a design's versions by cascade", async () => {
    const d = await designs.create(trial, { category: "dress", title: "cascade" });
    const seed = (await designs.get(trial, SEED_DESIGN))?.currentVersion;
    if (!seed) throw new Error("seed version missing");
    await withUser(trial, (tx) =>
      tx.insert(patternVersions).values({
        spec: seed.spec,
        measurements: seed.measurements,
        easeProfile: seed.easeProfile,
        engineVersion: seed.engineVersion,
        validationStatus: seed.validationStatus,
        designId: d.id,
        ownerId: TRIAL,
        versionNo: 1,

        inputHash: "cascade-hash",
      }),
    );
    const count = () =>
      withUser(trial, (tx) =>
        tx.select({ id: patternVersions.id }).from(patternVersions).where(eq(patternVersions.designId, d.id)),
      );
    expect(await count()).toHaveLength(1);
    expect(await designs.remove(trial, d.id)).toBe(true);
    expect(await count()).toHaveLength(0);
  });
});

describe("pattern versions repository on local Supabase", () => {
  const versions = createPatternVersionRepository(withUser);
  const SEED_DESIGN = "00000000-0000-4000-8000-0000000000d1";

  /**
   * A new version for a design, with a distinct hash.
   *
   * @param designId - Target design.
   * @param hash - Input hash.
   * @returns The input of `appendVersion`.
   */
  const input = (designId: string, hash: string) => ({
    designId,
    spec: seedDress,
    measurementSetId: null,
    measurements: sizeM,
    sizeLabel: "M",
    easeProfile: "regular" as const,
    options: {},
    engineVersion: "0.16.0",
    validationStatus: "pass" as const,
    inputHash: hash,
  });

  it("appends n+1, moves current_version_id, reuses an equal hash and serialises parallel saves", async () => {
    const d = await designs.create(trial, { category: "dress", title: "append" });
    const [x, y] = await Promise.all([
      versions.appendVersion(trial, input(d.id, "hx")),
      versions.appendVersion(trial, input(d.id, "hy")),
    ]);
    expect([x?.version.versionNo, y?.version.versionNo].sort((m, n) => (m ?? 0) - (n ?? 0))).toEqual([1, 2]);
    const latest = (await designs.get(trial, d.id))?.design.currentVersionId;
    const current = [x, y].find((r) => r?.version.versionNo === 2)?.version.id;
    expect(latest).toBe(current);
    const again = await versions.appendVersion(trial, input(d.id, latest === x?.version.id ? "hx" : "hy"));
    expect(again?.reused).toBe(true);
    expect((await versions.list(trial, d.id, { limit: 20, offset: 0 }))?.total).toBe(2);
    expect(await designs.remove(trial, d.id)).toBe(true);
  });

  it("rolls the insert back when a later step fails", async () => {
    const failing = createPatternVersionRepository(withUser, {
      afterInsert: () => {
        throw new Error("boom");
      },
    });
    const d = await designs.create(trial, { category: "dress", title: "rollback" });
    await expect(failing.appendVersion(trial, input(d.id, "hz"))).rejects.toThrow("boom");
    expect((await versions.list(trial, d.id, { limit: 20, offset: 0 }))?.total).toBe(0);
    expect((await designs.get(trial, d.id))?.design.currentVersionId).toBeNull();
    expect(await designs.remove(trial, d.id)).toBe(true);
  });

  it("hides another user's design and version, and the API role cannot update or delete a version", async () => {
    expect(await versions.appendVersion(pro, input(SEED_DESIGN, "hp"))).toBeUndefined();
    expect(await versions.list(pro, SEED_DESIGN, { limit: 20, offset: 0 })).toBeUndefined();
    const own = (await versions.list(trial, SEED_DESIGN, { limit: 1, offset: 0 }))?.items[0];
    if (!own) throw new Error("seed version missing");
    expect(await versions.get(pro, own.id)).toBeUndefined();
    await expect(
      withUser(trial, (tx) =>
        tx.update(patternVersions).set({ sizeLabel: "X" }).where(eq(patternVersions.id, own.id)),
      ),
    ).rejects.toThrow();
    await expect(
      withUser(trial, (tx) => tx.delete(patternVersions).where(eq(patternVersions.id, own.id))),
    ).rejects.toThrow();
  });
});
