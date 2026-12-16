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
  paidPiastres: number;
  amountPiastres: number;
  receivedBy: string;
  paidOn: string;
  voidedAt: string | null;
  voidReason: string | null;
  items: { id: string; kind?: string; voidedAt?: string | null }[];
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
 * Creates a client and an order of price 100000 for a user.
 *
 * @param userId - The owner.
 * @returns The order id.
 */
async function newOrder(userId: string): Promise<string> {
  const client = await body(await api.call(userId, "POST", "/clients", { name: "منى" }));
  const order = await body(
    await api.call(userId, "POST", "/orders", { clientId: client.id, title: "فستان", pricePiastres: 100000 }),
  );
  return order.id;
}

/**
 * Reads the paid amount of an order.
 *
 * @param userId - The owner.
 * @param orderId - The order.
 * @returns Piastres.
 */
async function paidOf(userId: string, orderId: string): Promise<number> {
  return (await body(await api.call(userId, "GET", `/orders/${orderId}`))).paidPiastres;
}

describe("order payments API", () => {
  it("records a payment, defaults the date and receiver, and moves the paid amount", async () => {
    const orderId = await newOrder(USER_A);
    const res = await api.call(USER_A, "POST", `/orders/${orderId}/payments`, {
      amountPiastres: 40000,
      method: "instapay",
    });
    expect(res.status).toBe(201);
    const payment = await body(res);
    expect(payment).toMatchObject({ amountPiastres: 40000, voidedAt: null });
    expect(payment.paidOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(payment.receivedBy.length).toBeGreaterThan(0);
    expect(await paidOf(USER_A, orderId)).toBe(40000);
  });

  it("refuses a payment over the remaining amount with ORDER_PAID_TOO_HIGH and keeps the total", async () => {
    const orderId = await newOrder(USER_A);
    await api.call(USER_A, "POST", `/orders/${orderId}/payments`, { amountPiastres: 90000, method: "cash" });
    const over = await api.call(USER_A, "POST", `/orders/${orderId}/payments`, {
      amountPiastres: 10001,
      method: "cash",
    });
    expect(over.status).toBe(422);
    expect((await body(over)).code).toBe("ORDER_PAID_TOO_HIGH");
    expect(await paidOf(USER_A, orderId)).toBe(90000);
    const exact = await api.call(USER_A, "POST", `/orders/${orderId}/payments`, {
      amountPiastres: 10000,
      method: "wallet",
    });
    expect(exact.status).toBe(201);
  });

  it("refuses a date in the future", async () => {
    const orderId = await newOrder(USER_A);
    const res = await api.call(USER_A, "POST", `/orders/${orderId}/payments`, {
      amountPiastres: 100,
      method: "cash",
      paidOn: "2999-01-01",
    });
    expect(res.status).toBe(422);
    expect((await body(res)).code).toBe("PAYMENT_DATE_IN_FUTURE");
  });

  it("voids a payment: paid drops, the row stays with the reason, history gets two events", async () => {
    const orderId = await newOrder(USER_A);
    const payment = await body(
      await api.call(USER_A, "POST", `/orders/${orderId}/payments`, {
        amountPiastres: 30000,
        method: "bank",
      }),
    );
    const voided = await api.call(USER_A, "POST", `/order-payments/${payment.id}/void`, { reason: "typo" });
    expect(voided.status).toBe(200);
    expect(await body(voided)).toMatchObject({ voidReason: "typo" });
    expect(await paidOf(USER_A, orderId)).toBe(0);
    const list = await body(await api.call(USER_A, "GET", `/orders/${orderId}/payments`));
    expect(list.items).toHaveLength(1);
    expect(list.items[0]?.voidedAt).not.toBeNull();
    const events = await body(await api.call(USER_A, "GET", `/orders/${orderId}/events`));
    expect(events.items.map((e) => e.kind)).toEqual(["created", "payment", "payment_void"]);
  });

  it("answers 409 ORDER_PAYMENT_VOIDED when voiding twice", async () => {
    const orderId = await newOrder(USER_A);
    const payment = await body(
      await api.call(USER_A, "POST", `/orders/${orderId}/payments`, { amountPiastres: 500, method: "cash" }),
    );
    await api.call(USER_A, "POST", `/order-payments/${payment.id}/void`, { reason: "one" });
    const again = await api.call(USER_A, "POST", `/order-payments/${payment.id}/void`, { reason: "two" });
    expect(again.status).toBe(409);
    expect((await body(again)).code).toBe("ORDER_PAYMENT_VOIDED");
  });

  it("frees the voided amount so a new payment can use it", async () => {
    const orderId = await newOrder(USER_A);
    const first = await body(
      await api.call(USER_A, "POST", `/orders/${orderId}/payments`, {
        amountPiastres: 100000,
        method: "cash",
      }),
    );
    await api.call(USER_A, "POST", `/order-payments/${first.id}/void`, { reason: "wrong order" });
    const again = await api.call(USER_A, "POST", `/orders/${orderId}/payments`, {
      amountPiastres: 100000,
      method: "cash",
    });
    expect(again.status).toBe(201);
  });

  it("turns a deposit on create into the first payment", async () => {
    const client = await body(await api.call(USER_A, "POST", "/clients", { name: "ليلى" }));
    const order = await body(
      await api.call(USER_A, "POST", "/orders", {
        clientId: client.id,
        title: "عباية",
        pricePiastres: 50000,
        paidPiastres: 20000,
      }),
    );
    const list = await body(await api.call(USER_A, "GET", `/orders/${order.id}/payments`));
    expect(list.items).toHaveLength(1);
    expect(await paidOf(USER_A, order.id)).toBe(20000);
  });

  it("hides another user's order and payment with 404", async () => {
    const orderId = await newOrder(USER_A);
    const payment = await body(
      await api.call(USER_A, "POST", `/orders/${orderId}/payments`, { amountPiastres: 500, method: "cash" }),
    );
    const post = await api.call(USER_B, "POST", `/orders/${orderId}/payments`, {
      amountPiastres: 1,
      method: "cash",
    });
    const list = await api.call(USER_B, "GET", `/orders/${orderId}/payments`);
    const voided = await api.call(USER_B, "POST", `/order-payments/${payment.id}/void`, { reason: "x" });
    expect([post.status, list.status, voided.status]).toEqual([404, 404, 404]);
    expect(await paidOf(USER_A, orderId)).toBe(500);
  });

  it("needs a token, a valid body and a reason", async () => {
    const orderId = await newOrder(USER_A);
    expect((await api.call(undefined, "GET", `/orders/${orderId}/payments`)).status).toBe(401);
    const bad = await api.call(USER_A, "POST", `/orders/${orderId}/payments`, {
      amountPiastres: 0,
      method: "cash",
    });
    expect(bad.status).toBe(400);
    const noReason = await api.call(USER_A, "POST", `/order-payments/${orderId}/void`, { reason: "" });
    expect(noReason.status).toBe(400);
  });
});
