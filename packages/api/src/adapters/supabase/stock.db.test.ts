/** Fabric stock against local Supabase (`pnpm db:reset`; run with `pnpm --filter @tafsila/api test:db`). */
import { loadDatabaseUrl } from "@tafsila/config";
import { afterAll, describe, expect, it } from "vitest";
import type { AuthContext } from "../../ports/token-verifier";
import { createStockRepository } from "./stock-repository";
import { createWithUser } from "./with-user";

const URL = loadDatabaseUrl() ?? "postgresql://api_app:api_app_local_only@127.0.0.1:54322/postgres";
const TRIAL = "00000000-0000-4000-8000-000000000001";

const stock = createStockRepository(createWithUser(URL));
const trial: AuthContext = { userId: TRIAL, role: "user", claims: { sub: TRIAL, role: "authenticated" } };
const created: string[] = [];

afterAll(async () => {
  for (const id of created) await stock.remove(trial, id).catch(() => false);
});

/**
 * Creates a cloth item for the trial user and remembers it.
 *
 * @returns The item id.
 */
async function newItem(): Promise<string> {
  const item = await stock.create(trial, { kind: "fabric", name: "Stock DB cloth", unit: "cm" });
  created.push(item.id);
  return item.id;
}

const purchase = { kind: "purchase", quantity: 1000, orderId: null, costPiastres: 100, note: null } as const;
const use = (quantity: number) =>
  ({ kind: "use", quantity: -quantity, orderId: null, costPiastres: null, note: null }) as const;

describe("stock on local Supabase", () => {
  it("lets only the uses that fit through when they arrive together", async () => {
    const id = await newItem();
    await stock.addMovement(trial, id, purchase);
    const results = await Promise.allSettled([
      stock.addMovement(trial, id, use(600)),
      stock.addMovement(trial, id, use(600)),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected");
    expect(rejected && "reason" in rejected && (rejected.reason as { code?: string }).code).toBe(
      "STOCK_NOT_ENOUGH",
    );
    expect((await stock.get(trial, id))?.quantity).toBe(400);
  });

  it("refuses to delete an item that has movements", async () => {
    const id = await newItem();
    await stock.addMovement(trial, id, purchase);
    await expect(stock.remove(trial, id)).rejects.toMatchObject({ code: "STOCK_ITEM_HAS_MOVEMENTS" });
  });
});
