/** Order payments against local Supabase (`pnpm db:reset`; run with `pnpm --filter @tafsila/api test:db`). */
import { loadDatabaseUrl } from "@tafsila/config";
import { afterAll, describe, expect, it } from "vitest";
import type { AuthContext } from "../../ports/token-verifier";
import { createClientRepository } from "./client-repository";
import { createOrderPaymentRepository } from "./order-payment-repository";
import { createOrderRepository } from "./order-repository";
import { createWithUser } from "./with-user";

const URL = loadDatabaseUrl() ?? "postgresql://api_app:api_app_local_only@127.0.0.1:54322/postgres";
const TRIAL = "00000000-0000-4000-8000-000000000001";

const withUser = createWithUser(URL);
const clients = createClientRepository(withUser);
const orders = createOrderRepository(withUser);
const payments = createOrderPaymentRepository(withUser);
const trial: AuthContext = { userId: TRIAL, role: "user", claims: { sub: TRIAL, role: "authenticated" } };
const created = { clients: [] as string[], orders: [] as string[] };

afterAll(async () => {
  for (const id of created.orders) await orders.remove(trial, id);
  for (const id of created.clients) await clients.remove(trial, id);
});

/**
 * Creates an order of the given price for the trial user and remembers it for cleanup.
 *
 * @param pricePiastres - Price in piastres.
 * @returns The order id.
 */
async function newOrder(pricePiastres: number): Promise<string> {
  const client = await clients.create(trial, { name: "Payments DB client" });
  created.clients.push(client.id);
  const order = await orders.create(trial, {
    clientId: client.id,
    title: "Paid",
    pricePiastres,
    paidPiastres: 0,
  });
  created.orders.push(order.id);
  return order.id;
}

const cash = {
  amountPiastres: 600,
  method: "cash",
  paidOn: "2026-12-01",
  receivedBy: "Test",
  note: null,
} as const;

describe("order payments on local Supabase", () => {
  it("keeps paid equal to the sum of live payments after create and void", async () => {
    const orderId = await newOrder(1000);
    const first = await payments.create(trial, orderId, cash);
    await payments.create(trial, orderId, { ...cash, amountPiastres: 300 });
    expect((await orders.get(trial, orderId))?.paidPiastres).toBe(900);
    await payments.void(trial, first.id, "typo");
    expect((await orders.get(trial, orderId))?.paidPiastres).toBe(300);
  });

  it("lets only one of two parallel payments through when together they pass the price", async () => {
    const orderId = await newOrder(1000);
    const results = await Promise.allSettled([
      payments.create(trial, orderId, cash),
      payments.create(trial, orderId, cash),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected");
    expect(rejected && "reason" in rejected && (rejected.reason as { code?: string }).code).toBe(
      "ORDER_PAID_TOO_HIGH",
    );
    expect((await orders.get(trial, orderId))?.paidPiastres).toBe(600);
  });

  it("refuses to void twice and writes payment events", async () => {
    const orderId = await newOrder(1000);
    const payment = await payments.create(trial, orderId, cash);
    await payments.void(trial, payment.id, "mistake");
    await expect(payments.void(trial, payment.id, "again")).rejects.toMatchObject({
      code: "ORDER_PAYMENT_VOIDED",
    });
    const kinds = (await orders.listEvents(trial, orderId)).map((e) => e.kind);
    expect(kinds).toEqual(["created", "payment", "payment_void"]);
  });
});
