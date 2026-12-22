import { beforeAll, describe, expect, it } from "vitest";
import type { WorkshopHome } from "@tafsila/schemas";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

/** The fixed "now": Thursday 17 December 2026, 10:00 in Cairo (UTC+2). */
const NOW = new Date("2026-12-17T08:00:00Z");
let now = NOW;
let api: MemoryApp;
const ids: Record<string, string> = {};

/**
 * Calls the API and reads the JSON body.
 *
 * @param userId - Caller, or undefined for none.
 * @param path - Path under /api.
 * @returns The status and the body.
 */
async function get<T>(userId: string | undefined, path: string): Promise<{ status: number; json: T }> {
  const res = await api.call(userId, "GET", path);
  return { status: res.status, json: (await res.json()) as T };
}

/**
 * Creates a client and returns its id.
 *
 * @param userId - Owner.
 * @param name - Client name.
 * @returns The id.
 */
async function newClient(userId: string, name: string): Promise<string> {
  return ((await (await api.call(userId, "POST", "/clients", { name })).json()) as { id: string }).id;
}

/**
 * Creates an order with optional stage, appointment and payments.
 *
 * @param userId - Owner.
 * @param order - Fields.
 * @returns The order id.
 */
async function seedOrder(
  userId: string,
  order: {
    clientId: string;
    title: string;
    price: number;
    dueDate: string;
    stage?: string;
    appointment?: { at: string; kind: string };
    pays?: [number, string][];
  },
): Promise<string> {
  const created = (await (
    await api.call(userId, "POST", "/orders", {
      clientId: order.clientId,
      title: order.title,
      pricePiastres: order.price,
      dueDate: order.dueDate,
      nextAppointment: order.appointment,
    })
  ).json()) as { id: string };
  if (order.stage) await api.call(userId, "POST", `/orders/${created.id}/stage`, { stage: order.stage });
  for (const [amountPiastres, paidOn] of order.pays ?? []) {
    await api.call(userId, "POST", `/orders/${created.id}/payments`, {
      amountPiastres,
      method: "cash",
      paidOn,
    });
  }
  return created.id;
}

beforeAll(async () => {
  api = await createMemoryApp({ clock: { now: () => now } });
  const mona = await newClient(USER_A, "منى");
  const hoda = await newClient(USER_A, "هدى");
  ids.sewing = await seedOrder(USER_A, {
    clientId: mona,
    title: "فستان",
    price: 100000,
    dueDate: "2026-12-10",
    stage: "sewing",
    appointment: { at: "2026-12-17T09:00:00+02:00", kind: "fitting" },
    pays: [
      [30000, "2026-12-02"],
      [20000, "2026-11-20"],
    ],
  });
  await seedOrder(USER_A, {
    clientId: hoda,
    title: "عباية",
    price: 60000,
    dueDate: "2026-12-30",
    stage: "ready",
    appointment: { at: "2026-12-17T22:30:00Z", kind: "delivery" }, // already the 18th in Cairo
    pays: [[10000, "2026-12-05"]],
  });
  await seedOrder(USER_A, {
    clientId: hoda,
    title: "بدلة",
    price: 50000,
    dueDate: "2026-12-12",
    stage: "delivered",
    pays: [[50000, "2026-12-12"]],
  });
  const other = await newClient(USER_B, "عميلة أخرى");
  await seedOrder(USER_B, {
    clientId: other,
    title: "طلب آخر",
    price: 900000,
    dueDate: "2026-11-01",
    appointment: { at: "2026-12-17T09:00:00+02:00", kind: "measuring" },
    pays: [[100000, "2026-12-06"]],
  });
});

describe("GET /workshop/home", () => {
  it("answers 401 without a token", async () => {
    expect((await get(undefined, "/workshop/home")).status).toBe(401);
  });

  it("returns every number equal to the payment reports", async () => {
    const { status, json } = await get<WorkshopHome>(USER_A, "/workshop/home");
    const summary = (
      await get<{ outstandingPiastres: number; monthly: unknown[]; late: { orders: number } }>(
        USER_A,
        "/order-payments/summary",
      )
    ).json;
    const outstanding = (
      await get<{ items: { daysLate: number; remainingPiastres: number }[] }>(
        USER_A,
        "/order-payments/outstanding",
      )
    ).json;
    expect(status).toBe(200);
    expect(json.owed?.piastres).toBe(summary.outstandingPiastres);
    expect(json.owed?.lateCount).toBe(summary.late.orders);
    expect(json.monthly).toEqual(summary.monthly);
    expect(json.lateTop?.map((row) => row.daysLate)).toEqual(
      outstanding.items.filter((item) => item.daysLate > 0).map((item) => item.daysLate),
    );
  });

  it("computes the money, the change against last month and the late row", async () => {
    const { json } = await get<WorkshopHome>(USER_A, "/workshop/home");
    expect(json.collected).toEqual({
      thisMonthPiastres: 90000, // 30000 + 10000 + 50000
      lastMonthPiastres: 20000,
      changePercent: 350,
    });
    expect(json.lateTop).toMatchObject([
      { clientName: "منى", orderTitle: "فستان", remainingPiastres: 50000, daysLate: 7 },
    ]);
  });

  it("counts open orders per stage and this week's deliveries", async () => {
    const { json } = await get<WorkshopHome>(USER_A, "/workshop/home");
    expect(json.orders.open).toBe(2);
    expect(json.orders.byStage.map((row) => [row.stage, row.count])).toEqual([
      ["waiting_deposit", 0],
      ["measuring", 0],
      ["sewing", 1],
      ["fitting", 0],
      ["ready", 1],
    ]);
    expect(json.orders.deliveredThisWeek).toBe(1);
    expect(json.clients.total).toBe(2);
  });

  it("lists only today's appointments in Cairo, never another workshop's", async () => {
    const { json } = await get<WorkshopHome>(USER_A, "/workshop/home");
    expect(json.appointmentsToday.map((a) => [a.orderTitle, a.kind])).toEqual([["فستان", "fitting"]]);
    now = new Date("2026-12-17T22:30:00Z"); // 00:30 on the 18th in Cairo
    const next = await get<WorkshopHome>(USER_A, "/workshop/home");
    now = NOW;
    expect(next.json.appointmentsToday.map((a) => a.orderTitle)).toEqual(["عباية"]);
  });

  it("returns zeros and six months for a new workshop", async () => {
    const { status, json } = await get<WorkshopHome>(
      "cccccccc-0000-4000-8000-00000000000c",
      "/workshop/home",
    );
    expect(status).toBe(200);
    expect(json.collected).toEqual({ thisMonthPiastres: 0, lastMonthPiastres: 0, changePercent: null });
    expect(json.orders.open).toBe(0);
    expect(json.monthly).toHaveLength(6);
    expect(json.appointmentsToday).toEqual([]);
    expect(json.lateTop).toEqual([]);
  });

  it("lists a delivered order with money left as late, with 0 days", async () => {
    const user = "dddddddd-0000-4000-8000-00000000000d";
    const client = await newClient(user, "سلمى");
    await seedOrder(user, {
      clientId: client,
      title: "طقم",
      price: 70000,
      dueDate: "2027-01-30",
      stage: "delivered",
      pays: [[20000, "2026-12-16"]],
    });
    const { json } = await get<WorkshopHome>(user, "/workshop/home");
    expect(json.lateTop).toMatchObject([{ orderTitle: "طقم", remainingPiastres: 50000, daysLate: 0 }]);
  });

  it("hides the money parts from a caller without the money permission, and keeps the counts", async () => {
    api.store.moneyDenied.add(USER_A);
    try {
      const { status, json } = await get<WorkshopHome>(USER_A, "/workshop/home");
      expect(status).toBe(200);
      expect(json).toMatchObject({ collected: null, owed: null, monthly: null, lateTop: null });
      expect(json.orders.open).toBe(2);
      expect(json.clients.total).toBe(2);
      expect(json.appointmentsToday).toHaveLength(1);
      expect(JSON.stringify(json)).not.toContain("remainingPiastres");
    } finally {
      api.store.moneyDenied.delete(USER_A);
    }
  });

  it("counts this week's delivery from Saturday", async () => {
    now = new Date("2099-01-03T08:00:00Z"); // a later week than the one the (real-clock) delivery event falls in
    const { json } = await get<WorkshopHome>(USER_A, "/workshop/home");
    now = NOW;
    expect(json.orders.deliveredThisWeek).toBe(0);
  });
});
