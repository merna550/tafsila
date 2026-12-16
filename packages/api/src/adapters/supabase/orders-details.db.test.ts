/** Order numbers, links and history against local Supabase (`pnpm db:reset`; run with `pnpm --filter @tafsila/api test:db`). */
import { loadDatabaseUrl } from "@tafsila/config";
import { afterAll, describe, expect, it } from "vitest";
import type { AuthContext } from "../../ports/token-verifier";
import { createClientRepository } from "./client-repository";
import { createDesignRepository } from "./design-repository";
import { createOrderRepository } from "./order-repository";
import { createWithUser } from "./with-user";

const URL = loadDatabaseUrl() ?? "postgresql://api_app:api_app_local_only@127.0.0.1:54322/postgres";
const TRIAL = "00000000-0000-4000-8000-000000000001";

const withUser = createWithUser(URL);
const clients = createClientRepository(withUser);
const orders = createOrderRepository(withUser);
const designs = createDesignRepository(withUser);
const trial: AuthContext = { userId: TRIAL, role: "user", claims: { sub: TRIAL, role: "authenticated" } };
const created = { clients: [] as string[], orders: [] as string[] };

afterAll(async () => {
  for (const id of created.orders) await orders.remove(trial, id);
  for (const id of created.clients) await clients.remove(trial, id);
});

/**
 * Creates a client for the trial user and remembers it for cleanup.
 *
 * @returns The client id.
 */
async function newClient(): Promise<string> {
  const client = await clients.create(trial, { name: "Orders DB client" });
  created.clients.push(client.id);
  return client.id;
}

describe("order details on local Supabase", () => {
  it("gives ten parallel creates ten different consecutive numbers", async () => {
    const clientId = await newClient();
    const made = await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        orders.create(trial, { clientId, title: `Parallel ${index}`, pricePiastres: 0, paidPiastres: 0 }),
      ),
    );
    created.orders.push(...made.map((order) => order.id));
    const numbers = made.map((order) => order.number).sort((a, b) => a - b);
    expect(new Set(numbers).size).toBe(10);
    expect(numbers.at(-1)).toBe((numbers[0] ?? 0) + 9);
  });

  it("writes created and stage events with the actor and derives deliveredAt", async () => {
    const clientId = await newClient();
    const order = await orders.create(trial, {
      clientId,
      title: "History",
      pricePiastres: 0,
      paidPiastres: 0,
    });
    created.orders.push(order.id);
    await orders.update(trial, order.id, { stage: "sewing" });
    const delivered = await orders.update(trial, order.id, { stage: "delivered" });
    expect(delivered?.deliveredAt).not.toBeNull();
    const events = await orders.listEvents(trial, order.id);
    expect(events.map((e) => [e.kind, e.fromStage, e.toStage])).toEqual([
      ["created", null, "waiting_deposit"],
      ["stage", "waiting_deposit", "sewing"],
      ["stage", "sewing", "delivered"],
    ]);
    expect(events.every((e) => e.actorId === TRIAL)).toBe(true);
  });

  it("keeps the order and clears the link when the linked design is deleted", async () => {
    const clientId = await newClient();
    const design = await designs.create(trial, { category: "dress", title: "Linked" });
    const order = await orders.create(trial, {
      clientId,
      title: "Linked order",
      pricePiastres: 0,
      paidPiastres: 0,
      designId: design.id,
    });
    created.orders.push(order.id);
    expect(order.designId).toBe(design.id);
    await designs.remove(trial, design.id);
    expect(await orders.get(trial, order.id)).toMatchObject({ designId: null, title: "Linked order" });
  });

  it("finds orders by number, text and Cairo appointment day", async () => {
    const clientId = await newClient();
    const order = await orders.create(trial, {
      clientId,
      title: "Searchable 100%",
      pricePiastres: 0,
      paidPiastres: 0,
      nextAppointment: { at: "2031-03-03T23:30:00+02:00", kind: "fitting" },
    });
    created.orders.push(order.id);
    const base = { limit: 20, offset: 0 };
    expect((await orders.list(trial, { ...base, q: String(order.number) })).items.map((o) => o.id)).toContain(
      order.id,
    );
    expect((await orders.list(trial, { ...base, q: "100%" })).items.map((o) => o.id)).toContain(order.id);
    const day = await orders.list(trial, { ...base, appointmentOn: "2031-03-03" });
    expect(day.items.map((o) => o.id)).toEqual([order.id]);
    expect((await orders.list(trial, { ...base, appointmentOn: "2031-03-04" })).total).toBe(0);
  });

  it("records a message event with the template only", async () => {
    const clientId = await newClient();
    const order = await orders.create(trial, {
      clientId,
      title: "Message order",
      pricePiastres: 1000,
      paidPiastres: 0,
    });
    created.orders.push(order.id);
    const event = await orders.recordMessage(trial, order.id, "stageUpdate");
    expect(event).toMatchObject({ kind: "message", actorId: TRIAL, data: { template: "stageUpdate" } });
    expect((await orders.listEvents(trial, order.id)).map((e) => e.kind)).toContain("message");
  });
});
