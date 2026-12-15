/** Client phone, filters and order summary against local Supabase (`pnpm db:reset`; run with `pnpm --filter @tafsila/api test:db`). */
import { loadDatabaseUrl } from "@tafsila/config";
import { afterAll, describe, expect, it } from "vitest";
import type { AuthContext } from "../../ports/token-verifier";
import { createClientRepository } from "./client-repository";
import { createWithUser } from "./with-user";

const URL = loadDatabaseUrl() ?? "postgresql://api_app:api_app_local_only@127.0.0.1:54322/postgres";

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

const clients = createClientRepository(createWithUser(URL));
const trial = ctxOf("00000000-0000-4000-8000-000000000001");
const pro = ctxOf("00000000-0000-4000-8000-000000000002");
const created: string[] = [];

afterAll(async () => {
  for (const id of created) await clients.remove(trial, id);
});

describe("client phone, filters and order summary on local Supabase", () => {
  it("stores the phone and maps a duplicate to CLIENT_PHONE_TAKEN, per workshop", async () => {
    const phone = "+201000000091";
    const c = await clients.create(trial, { name: "Phone client", phone, area: "Nasr City", tags: ["VIP"] });
    created.push(c.id);
    expect(c).toMatchObject({ phone, area: "Nasr City", tags: ["VIP"] });
    await expect(clients.create(trial, { name: "Dup", phone })).rejects.toMatchObject({
      code: "CLIENT_PHONE_TAKEN",
    });
    const other = await clients.create(pro, { name: "Other workshop", phone });
    await clients.remove(pro, other.id);
    expect(await clients.update(trial, c.id, { phone: null, tags: [] })).toMatchObject({
      phone: null,
      tags: [],
    });
  });

  it("imports many in one statement and skips a phone she already has without an error", async () => {
    const taken = await clients.create(trial, { name: "Taken", phone: "+201000000093" });
    created.push(taken.id);
    const made = await clients.importMany(trial, [
      { name: "Imported", phone: "+201000000094", area: "Giza" },
      { name: "Late duplicate", phone: "+201000000093" },
    ]);
    expect([...made.keys()]).toEqual(["+201000000094"]);
    created.push(...made.values());
    const existing = await clients.existingPhones(trial, ["+201000000093", "+201000000094", "+201000000095"]);
    expect(existing.has("+201000000093") && existing.has("+201000000094")).toBe(true);
    expect(existing.has("+201000000095")).toBe(false);
  });

  it("finds a client by phone digits and by the owes and open filters", async () => {
    const c = await clients.create(trial, { name: "Owing client", phone: "+201000000092" });
    created.push(c.id);
    const found = await clients.list(trial, { q: "0000000092", limit: 20, offset: 0 });
    expect(found.items.map((x) => x.id)).toEqual([c.id]);
    const owes = await clients.list(pro, { filter: "owes", limit: 100, offset: 0 });
    expect(owes.items.length).toBeGreaterThan(0);
    expect(owes.items.every((x) => x.summary.balancePiastres > 0)).toBe(true);
    const open = await clients.list(pro, { filter: "open", limit: 100, offset: 0 });
    expect(open.items.every((x) => x.summary.ordersCount > 0)).toBe(true);
    const old = await clients.list(trial, { filter: "old_measurements", limit: 100, offset: 0 });
    expect(old.items.some((x) => x.id === c.id)).toBe(true);
  });
});
