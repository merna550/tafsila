import { beforeAll, describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

/** The fixed "now": 16 December 2026, 10:00 in Cairo (UTC+2). */
const NOON = new Date("2026-12-16T08:00:00Z");
let now = NOON;
let api: MemoryApp;
const ids: Record<string, string> = {};

/** Loose shape of the JSON bodies these tests read. */
interface Json {
  id: string;
  code: string;
  total: number;
  items: {
    id: string;
    status: string;
    method: string;
    paidOn: string;
    client: { name: string };
    orderTitle: string;
    remainingPiastres: number;
    daysLate: number;
    openOrders: number;
    oldestLateOrder: { title: string } | null;
  }[];
  collectedPiastres: number;
  paymentCount: number;
  outstandingPiastres: number;
  outstandingClients: number;
  late: { amountPiastres: number; clients: number; orders: number };
  methodSplitPercent: Record<string, number>;
  monthly: { month: string; collectedPiastres: number }[];
  totalPiastres: number;
}

/**
 * Calls the API as a user and reads the JSON body.
 *
 * @param userId - The caller.
 * @param path - Path under /api.
 * @returns The parsed body and the status.
 */
async function get(userId: string, path: string): Promise<{ status: number; json: Json }> {
  const res = await api.call(userId, "GET", path);
  return { status: res.status, json: (await res.json()) as Json };
}

/**
 * Creates a client, returning its id.
 *
 * @param userId - Owner.
 * @param name - Client name.
 * @returns The client id.
 */
async function newClient(userId: string, name: string): Promise<string> {
  return ((await (await api.call(userId, "POST", "/clients", { name })).json()) as Json).id;
}

/**
 * Creates an order, optionally moves its stage and records payments (a `void` entry is voided right away).
 *
 * @param userId - Owner.
 * @param order - Order fields, stage and payments `[amount, method, paidOn, void?]`.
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
    pays: [number, string, string, boolean?][];
  },
): Promise<string> {
  const created = (await (
    await api.call(userId, "POST", "/orders", {
      clientId: order.clientId,
      title: order.title,
      pricePiastres: order.price,
      dueDate: order.dueDate,
    })
  ).json()) as Json;
  if (order.stage) await api.call(userId, "POST", `/orders/${created.id}/stage`, { stage: order.stage });
  for (const [amountPiastres, method, paidOn, voided] of order.pays) {
    const pay = (await (
      await api.call(userId, "POST", `/orders/${created.id}/payments`, { amountPiastres, method, paidOn })
    ).json()) as Json;
    if (voided) await api.call(userId, "POST", `/order-payments/${pay.id}/void`, { reason: "mistake" });
  }
  return created.id;
}

beforeAll(async () => {
  api = await createMemoryApp({ clock: { now: () => now } });
  const mona = await newClient(USER_A, "منى");
  const hoda = await newClient(USER_A, "هدى");
  ids.o1 = await seedOrder(USER_A, {
    clientId: mona,
    title: "فستان",
    price: 100000,
    dueDate: "2026-12-20",
    stage: "sewing",
    pays: [
      [30000, "cash", "2026-12-02"],
      [20000, "instapay", "2026-12-10"],
    ],
  });
  ids.o2 = await seedOrder(USER_A, {
    clientId: mona,
    title: "عباية",
    price: 60000,
    dueDate: "2026-12-01",
    stage: "sewing",
    pays: [[10000, "wallet", "2026-11-20"]],
  });
  ids.o3 = await seedOrder(USER_A, {
    clientId: hoda,
    title: "بدلة",
    price: 80000,
    dueDate: "2026-12-30",
    stage: "delivered",
    pays: [[30000, "bank", "2026-10-20"]],
  });
  ids.o4 = await seedOrder(USER_A, {
    clientId: hoda,
    title: "تنورة",
    price: 40000,
    dueDate: "2026-12-10",
    stage: "ready",
    pays: [
      [10000, "cash", "2026-12-04", true],
      [40000, "cash", "2026-12-05"],
    ],
  });
  const other = await newClient(USER_B, "عميلة أخرى");
  await seedOrder(USER_B, {
    clientId: other,
    title: "طلب آخر",
    price: 500000,
    dueDate: "2026-11-01",
    pays: [[100000, "cash", "2026-12-06"]],
  });
});

describe("GET /order-payments", () => {
  it("lists live payments newest first with the derived status; voided ones are left out", async () => {
    const { status, json } = await get(USER_A, "/order-payments");
    expect(status).toBe(200);
    expect(json.total).toBe(5);
    expect(json.items.map((i) => [i.paidOn, i.status, i.client.name])).toEqual([
      ["2026-12-10", "partial", "منى"],
      ["2026-12-05", "full", "هدى"],
      ["2026-12-02", "deposit", "منى"],
      ["2026-11-20", "deposit", "منى"],
      ["2026-10-20", "deposit", "هدى"],
    ]);
  });

  it("filters by period, method and text, and pages", async () => {
    expect((await get(USER_A, "/order-payments?method=cash")).json.items).toHaveLength(2);
    expect((await get(USER_A, "/order-payments?from=2026-12-01&to=2026-12-05")).json.total).toBe(2);
    expect(
      (await get(USER_A, "/order-payments?q=" + encodeURIComponent("بدلة"))).json.items.map(
        (i) => i.orderTitle,
      ),
    ).toEqual(["بدلة"]);
    expect((await get(USER_A, "/order-payments?q=هدى")).json.total).toBe(2);
    const page = (await get(USER_A, "/order-payments?limit=2&offset=1")).json;
    expect(page.total).toBe(5);
    expect(page.items.map((i) => i.paidOn)).toEqual(["2026-12-05", "2026-12-02"]);
  });

  it("refuses a period that ends before it starts", async () => {
    const { status, json } = await get(USER_A, "/order-payments?from=2026-12-05&to=2026-12-01");
    expect(status).toBe(400);
    expect(json.code).toBe("VALIDATION_FAILED");
  });
});

describe("GET /order-payments/summary", () => {
  it("matches the hand-computed numbers for this month, voided payments excluded", async () => {
    const { status, json } = await get(USER_A, "/order-payments/summary");
    expect(status).toBe(200);
    expect(json).toMatchObject({
      from: "2026-12-01",
      to: "2026-12-16",
      collectedPiastres: 90000,
      paymentCount: 3,
      outstandingPiastres: 150000,
      outstandingClients: 2,
      late: { amountPiastres: 100000, clients: 2, orders: 2 },
      methodSplitPercent: { cash: 78, instapay: 22, wallet: 0, bank: 0, other: 0 },
    });
    expect(json.monthly).toEqual([
      { month: "2026-07", collectedPiastres: 0 },
      { month: "2026-08", collectedPiastres: 0 },
      { month: "2026-09", collectedPiastres: 0 },
      { month: "2026-10", collectedPiastres: 30000 },
      { month: "2026-11", collectedPiastres: 10000 },
      { month: "2026-12", collectedPiastres: 90000 },
    ]);
  });

  it("sums an explicit period and keeps the six months", async () => {
    const { json } = await get(USER_A, "/order-payments/summary?from=2026-10-01&to=2026-11-30");
    expect(json).toMatchObject({
      collectedPiastres: 40000,
      paymentCount: 2,
      methodSplitPercent: { bank: 75, wallet: 25, cash: 0 },
    });
    expect(json.monthly).toHaveLength(6);
  });

  it("counts a delivered unpaid order as late even with a due date ahead, and a passed due date as late", async () => {
    const { json } = await get(USER_A, "/order-payments/outstanding");
    const hoda = json.items.find((i) => i.client.name === "هدى");
    expect(hoda).toMatchObject({
      remainingPiastres: 50000,
      openOrders: 1,
      daysLate: 0,
      oldestLateOrder: { title: "بدلة" },
    });
    const mona = json.items.find((i) => i.client.name === "منى");
    expect(mona).toMatchObject({
      remainingPiastres: 100000,
      openOrders: 2,
      daysLate: 15,
      oldestLateOrder: { title: "عباية" },
    });
  });

  it("flips an order to late at Cairo midnight, not UTC midnight", async () => {
    try {
      now = new Date("2026-12-19T21:59:00Z"); // 23:59 on the 19th in Cairo
      expect((await get(USER_A, "/order-payments/summary")).json.late.orders).toBe(2);
      now = new Date("2026-12-19T22:01:00Z"); // 00:01 on the 20th in Cairo: still not past 2026-12-20
      expect((await get(USER_A, "/order-payments/summary")).json.late.orders).toBe(2);
      now = new Date("2026-12-20T22:01:00Z"); // 00:01 on the 21st: the dress is now late
      expect((await get(USER_A, "/order-payments/summary")).json.late.orders).toBe(3);
    } finally {
      now = NOON;
    }
  });
});

describe("GET /order-payments/outstanding", () => {
  it("lists the biggest balance first with a total", async () => {
    const { status, json } = await get(USER_A, "/order-payments/outstanding");
    expect(status).toBe(200);
    expect(json.items.map((i) => i.remainingPiastres)).toEqual([100000, 50000]);
    expect(json.totalPiastres).toBe(150000);
  });
});

describe("another workshop", () => {
  it("never sees or changes the numbers of the first one", async () => {
    expect((await get(USER_B, "/order-payments")).json.total).toBe(1);
    const summary = (await get(USER_B, "/order-payments/summary")).json;
    expect(summary).toMatchObject({
      collectedPiastres: 100000,
      outstandingPiastres: 400000,
      outstandingClients: 1,
      late: { orders: 1 },
    });
    expect((await get(USER_B, "/order-payments/outstanding")).json.items.map((i) => i.client.name)).toEqual([
      "عميلة أخرى",
    ]);
    expect((await get("cccccccc-0000-4000-8000-00000000000c", "/order-payments")).json.total).toBe(0);
  });

  it("needs a token", async () => {
    for (const path of ["/order-payments", "/order-payments/summary", "/order-payments/outstanding"]) {
      expect((await api.call(undefined, "GET", path)).status).toBe(401);
    }
  });
});
