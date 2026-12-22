/** Workshop home queries against local Supabase (`pnpm db:reset`; run with `pnpm --filter @tafsila/api test:db`). */
import { loadDatabaseUrl } from "@tafsila/config";
import { ORDER_STAGES } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import type { AuthContext } from "../../ports/token-verifier";
import { createWorkshopHomeRepository } from "./workshop-home-repository";
import { createWithUser } from "./with-user";

const URL = loadDatabaseUrl() ?? "postgresql://api_app:api_app_local_only@127.0.0.1:54322/postgres";
/** A workshop with seed data (seed.sql). */
const PRO = "00000000-0000-4000-8000-000000000002";
/** Periods far in the future and far in the past. */
const NOTHING = { weekStart: "2999-01-01", monthStart: "2999-01-01" };
const EVERYTHING = { weekStart: "2000-01-01", monthStart: "2000-01-01" };

const home = createWorkshopHomeRepository(createWithUser(URL));
const pro: AuthContext = { userId: PRO, role: "user", claims: { sub: PRO, role: "authenticated" } };

describe("workshop home on local Supabase", () => {
  it("counts every stage, and new clients only inside the period", async () => {
    const all = await home.counts(pro, EVERYTHING);
    const none = await home.counts(pro, NOTHING);
    expect(Object.keys(all.byStage).toSorted((a, b) => a.localeCompare(b))).toEqual(
      ORDER_STAGES.toSorted((a, b) => a.localeCompare(b)),
    );
    expect(all.newClients).toBe(all.totalClients);
    expect(none.newClients).toBe(0);
    expect(none.deliveredThisWeek).toBe(0);
    expect(none.totalClients).toBe(all.totalClients);
  });

  it("finds no appointment on a day nobody booked", async () => {
    expect(await home.appointmentsOn(pro, "2999-01-01")).toEqual([]);
  });
});
