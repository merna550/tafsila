/** Pricing against local Supabase (`pnpm db:reset`; run with `pnpm --filter @tafsila/api test:db`). */
import { loadDatabaseUrl } from "@tafsila/config";
import { afterAll, describe, expect, it } from "vitest";
import type { AuthContext } from "../../ports/token-verifier";
import { createQuoteRepository } from "./quote-repository";
import { createWithUser } from "./with-user";

const URL = loadDatabaseUrl() ?? "postgresql://api_app:api_app_local_only@127.0.0.1:54322/postgres";
const PRO = "00000000-0000-4000-8000-000000000002";
const TRIAL = "00000000-0000-4000-8000-000000000001";
/** The seed's delivered Kaftan, priced at 150000 with a cost of 141900. */
const KAFTAN = "00000000-0000-4000-8000-0000000000c6";

const quotes = createQuoteRepository(createWithUser(URL));
const pro: AuthContext = { userId: PRO, role: "user", claims: { sub: PRO, role: "authenticated" } };
const trial: AuthContext = { userId: TRIAL, role: "user", claims: { sub: TRIAL, role: "authenticated" } };
const created: string[] = [];

afterAll(async () => {
  for (const id of created) await quotes.removeTemplate(pro, id).catch(() => false);
});

describe("pricing on local Supabase", () => {
  it("reads the seed quote of the Kaftan and lists it as a delivered order with a cost", async () => {
    expect((await quotes.get(pro, KAFTAN))?.costPiastres).toBe(141900);
    const delivered = await quotes.listDelivered(pro);
    expect(delivered.find((row) => row.orderId === KAFTAN)).toMatchObject({
      pricePiastres: 150000,
      costPiastres: 141900,
    });
  });

  it("hides the quote from another workshop", async () => {
    expect(await quotes.get(trial, KAFTAN)).toBeUndefined();
    expect(await quotes.listDelivered(trial)).toEqual([]);
  });

  it("creates and deletes a template", async () => {
    const template = await quotes.createTemplate(pro, { name: "DB template", lines: [], marginPercent: 20 });
    created.push(template.id);
    expect((await quotes.listTemplates(pro)).some((row) => row.id === template.id)).toBe(true);
    expect(await quotes.removeTemplate(trial, template.id)).toBe(false);
    expect(await quotes.removeTemplate(pro, template.id)).toBe(true);
  });
});
