import { loadDatabaseUrl } from "@tafsila/config";
import { describe, expect, it } from "vitest";
import type { AuthContext } from "../../ports/token-verifier";
import { createSizeChartRepository } from "./size-chart-repository";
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

const trial = ctxOf("00000000-0000-4000-8000-000000000001");
const pro = ctxOf("00000000-0000-4000-8000-000000000002");
const charts = createSizeChartRepository(createWithUser(URL));

describe("workshop size charts on local Supabase", () => {
  it("creates, replaces and deletes her own chart; the system chart and other workshops are out of reach", async () => {
    const standard = await charts.getDefault(trial);
    expect(standard).toBeDefined();
    if (!standard) return;
    const draft = {
      name: "DB workshop chart",
      labelling: "letters" as const,
      sizeOrder: ["S", "M", "L", "XL", "XXL"],
      baseSize: "M",
      sizes: standard.sizes,
      edited: {},
    };
    const own = await charts.createWorkshop(trial, draft);
    expect(own).toMatchObject({ name: "DB workshop chart", isSystem: false });
    expect(await charts.getWorkshop(pro, own.id)).toBeUndefined();
    expect((await charts.listWorkshop(pro)).some((item) => item.id === own.id)).toBe(false);
    expect(await charts.replaceWorkshop(pro, own.id, draft)).toBeUndefined();
    expect(await charts.replaceWorkshop(trial, own.id, { ...draft, name: "Renamed" })).toMatchObject({
      name: "Renamed",
    });
    const system = (await charts.listWorkshop(trial)).find((item) => item.isSystem);
    expect(system).toBeDefined();
    expect(await charts.replaceWorkshop(trial, system?.id ?? "", draft)).toBeUndefined();
    expect(await charts.removeWorkshop(trial, system?.id ?? "")).toBe(false);
    expect(await charts.removeWorkshop(pro, own.id)).toBe(false);
    expect(await charts.removeWorkshop(trial, own.id)).toBe(true);
  });
});
