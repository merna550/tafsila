import { beforeAll, describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

let api: MemoryApp;
beforeAll(async () => {
  api = await createMemoryApp();
});

/** Loose shape of the JSON bodies these tests read. */
interface Json {
  id: string;
  code: string;
  stage: string;
  paidPiastres: number;
  clientName: string;
  total: number;
  items: { id: string }[];
}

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
 * Creates a client for a user.
 *
 * @param userId - The owner.
 * @returns The client id.
 */
async function newClient(userId: string): Promise<string> {
  return (await body(await api.call(userId, "POST", "/clients", { name: "منى" }))).id;
}

/**
 * Creates an order for a user's client.
 *
 * @param userId - The owner.
 * @param extra - Extra body fields.
 * @returns The created order.
 */
async function newOrder(userId: string, extra: Record<string, unknown> = {}): Promise<Json> {
  const clientId = await newClient(userId);
  const res = await api.call(userId, "POST", "/orders", {
    clientId,
    title: "فستان",
    pricePiastres: 100000,
    ...extra,
  });
  expect(res.status).toBe(201);
  return body(res);
}

describe("orders API", () => {
  it("creates an order that waits for the deposit and shows the client name", async () => {
    const order = await newOrder(USER_A);
    expect(order).toMatchObject({ stage: "waiting_deposit", paidPiastres: 0, clientName: "منى" });
  });

  it("requires sign-in", async () => {
    expect((await api.call(undefined, "GET", "/orders")).status).toBe(401);
  });

  it("refuses an order for a client of someone else with 404", async () => {
    const clientId = await newClient(USER_B);
    const res = await api.call(USER_A, "POST", "/orders", { clientId, title: "x" });
    expect(res.status).toBe(404);
  });

  it("refuses paid above price with ORDER_PAID_TOO_HIGH", async () => {
    const clientId = await newClient(USER_A);
    const res = await api.call(USER_A, "POST", "/orders", {
      clientId,
      title: "x",
      pricePiastres: 100,
      paidPiastres: 200,
    });
    expect(res.status).toBe(422);
    expect((await body(res)).code).toBe("ORDER_PAID_TOO_HIGH");
  });

  it("refuses a paid amount on PATCH with PAID_FIELD_MOVED and keeps the order", async () => {
    const order = await newOrder(USER_A);
    const res = await api.call(USER_A, "PATCH", `/orders/${order.id}`, { paidPiastres: 40000 });
    expect(res.status).toBe(422);
    expect((await body(res)).code).toBe("PAID_FIELD_MOVED");
    expect((await body(await api.call(USER_A, "GET", `/orders/${order.id}`))).paidPiastres).toBe(0);
  });

  it("refuses a price below what was already paid", async () => {
    const order = await newOrder(USER_A, { paidPiastres: 50000 });
    const res = await api.call(USER_A, "PATCH", `/orders/${order.id}`, { pricePiastres: 40000 });
    expect(res.status).toBe(422);
    expect((await body(res)).code).toBe("ORDER_PAID_TOO_HIGH");
  });

  it("moves an order to any stage", async () => {
    const order = await newOrder(USER_A);
    const res = await api.call(USER_A, "POST", `/orders/${order.id}/stage`, { stage: "sewing" });
    expect((await body(res)).stage).toBe("sewing");
    const back = await api.call(USER_A, "POST", `/orders/${order.id}/stage`, { stage: "measuring" });
    expect((await body(back)).stage).toBe("measuring");
  });

  it("rejects an unknown stage with 400", async () => {
    const order = await newOrder(USER_A);
    const res = await api.call(USER_A, "POST", `/orders/${order.id}/stage`, { stage: "flying" });
    expect(res.status).toBe(400);
  });

  it("lists only the caller's orders and filters by stage", async () => {
    const mine = await newOrder(USER_A);
    await newOrder(USER_B);
    await api.call(USER_A, "POST", `/orders/${mine.id}/stage`, { stage: "ready" });
    const ready = await body(await api.call(USER_A, "GET", "/orders?stage=ready"));
    expect(ready.items.map((o) => o.id)).toContain(mine.id);
    const all = await body(await api.call(USER_A, "GET", "/orders"));
    expect(all.items.length).toBeGreaterThan(0);
    const other = await body(await api.call(USER_B, "GET", "/orders?stage=ready"));
    expect(other.items.map((o) => o.id)).not.toContain(mine.id);
  });

  it("answers 404 for another user's order on read, edit, stage and delete", async () => {
    const order = await newOrder(USER_A);
    for (const [method, path, payload] of [
      ["GET", `/orders/${order.id}`, undefined],
      ["PATCH", `/orders/${order.id}`, { title: "y" }],
      ["POST", `/orders/${order.id}/stage`, { stage: "sewing" }],
      ["DELETE", `/orders/${order.id}`, undefined],
    ] as const) {
      expect((await api.call(USER_B, method, path, payload)).status).toBe(404);
    }
  });

  it("deletes an order", async () => {
    const order = await newOrder(USER_A);
    expect((await api.call(USER_A, "DELETE", `/orders/${order.id}`)).status).toBe(204);
    expect((await api.call(USER_A, "GET", `/orders/${order.id}`)).status).toBe(404);
  });

  it("blocks deleting a client that has orders", async () => {
    const order = await newOrder(USER_A);
    const clientId = (await body(await api.call(USER_A, "GET", `/orders/${order.id}`))) as unknown as {
      clientId: string;
    };
    const res = await api.call(USER_A, "DELETE", `/clients/${clientId.clientId}`);
    expect(res.status).toBe(409);
    expect((await body(res)).code).toBe("CLIENT_HAS_ORDERS");
  });
});
