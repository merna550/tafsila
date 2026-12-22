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
  saved: boolean;
  pricePiastres: number;
  costPiastres: number;
  suggestedPiastres: number;
  roundedPiastres: number;
  finalPiastres: number;
  marginPercent: number | null;
  overheadPercent: number;
  updatedAt: string | null;
  lines: {
    kind: string;
    label: string | null;
    quantityMilli: number;
    unitPiastres: number;
    totalPiastres: number;
  }[];
  items: {
    id: string;
    kind?: string;
    orderId?: string;
    marginPercent?: number | null;
    month?: string;
    name?: string;
    data?: Record<string, unknown>;
  }[];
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

/** The board's example: lines that cost 4,350 EGP without overhead. */
const BOARD_LINES = [
  { kind: "main_fabric", label: "Crepe", quantityMilli: 2500, unitPiastres: 100000 },
  { kind: "lining", quantityMilli: 1000, unitPiastres: 50000 },
  { kind: "accessories", quantityMilli: 7000, unitPiastres: 5000 },
  { kind: "labour", quantityMilli: 4000, unitPiastres: 25000 },
];

/** The first client of each user (the plan limits how many clients one account may have). */
const clients = new Map<string, Json>();

/**
 * Reads or creates the client the orders of a user belong to.
 *
 * @param userId - The owner.
 * @returns The client.
 */
async function clientOf(userId: string): Promise<Json> {
  const known = clients.get(userId);
  if (known) return known;
  const created = await body(await api.call(userId, "POST", "/clients", { name: "منى" }));
  clients.set(userId, created);
  return created;
}

/**
 * Creates an order for a user.
 *
 * @param userId - The owner.
 * @param extra - Fields added to the default order (price 100000).
 * @returns The order id.
 */
async function newOrder(userId: string, extra: Record<string, unknown> = {}): Promise<string> {
  const client = await clientOf(userId);
  const order = await body(
    await api.call(userId, "POST", "/orders", {
      clientId: client.id,
      title: "فستان",
      pricePiastres: 100000,
      ...extra,
    }),
  );
  if (!order.id) throw new Error(JSON.stringify(order));
  return order.id;
}

/**
 * Saves the board's quote on an order.
 *
 * @param userId - The owner.
 * @param orderId - The order.
 * @param extra - Fields added to the save body.
 * @returns The response.
 */
const saveBoard = (userId: string, orderId: string, extra: Record<string, unknown> = {}) =>
  api.call(userId, "PUT", `/orders/${orderId}/quote`, {
    lines: BOARD_LINES,
    marginPercent: 80,
    overheadPercent: 0,
    ...extra,
  });

describe("order quote API", () => {
  it("prices the board's example: cost 4,350 EGP at 80% is 7,830 EGP (7,850 rounded)", async () => {
    const orderId = await newOrder(USER_A);
    const res = await saveBoard(USER_A, orderId);
    expect(res.status).toBe(200);
    expect(await body(res)).toMatchObject({
      saved: true,
      costPiastres: 435000,
      suggestedPiastres: 783000,
      roundedPiastres: 785000,
      finalPiastres: 783000,
    });
    const rounded = await body(await saveBoard(USER_A, orderId, { rounding: "50" }));
    expect(rounded.finalPiastres).toBe(785000);
    const decided = await body(await saveBoard(USER_A, orderId, { finalPiastres: 800000 }));
    expect(decided).toMatchObject({ finalPiastres: 800000, suggestedPiastres: 783000 });
  });

  it("adds the workshop's overhead and hourly rate when the request leaves them out", async () => {
    await api.call(USER_A, "PUT", "/workshop/profile", { hourlyRatePiastres: 20000, overheadPercent: 10 });
    const orderId = await newOrder(USER_A);
    const res = await api.call(USER_A, "PUT", `/orders/${orderId}/quote`, {
      lines: [{ kind: "labour", quantityMilli: 5000, unitPiastres: null }],
      marginPercent: 0,
    });
    const quote = await body(res);
    expect(quote.overheadPercent).toBe(10);
    expect(quote.lines.map((line) => [line.kind, line.totalPiastres])).toEqual([
      ["labour", 100000],
      ["overhead", 10000],
    ]);
    expect(quote.costPiastres).toBe(110000);
  });

  it("keeps the last save and reads it back", async () => {
    const orderId = await newOrder(USER_A);
    await saveBoard(USER_A, orderId);
    await saveBoard(USER_A, orderId, { marginPercent: 10 });
    const read = await body(await api.call(USER_A, "GET", `/orders/${orderId}/quote`));
    expect(read).toMatchObject({ saved: true, marginPercent: 10, suggestedPiastres: 478500 });
    expect(read.updatedAt).not.toBeNull();
  });

  it("prefills an order without a quote from the fabric calculation and the stock", async () => {
    await api.call(USER_A, "POST", "/stock", {
      kind: "fabric",
      name: "Black crepe",
      unit: "cm",
      costPiastres: 12000,
    });
    const orderId = await newOrder(USER_A, { fabricNote: "black crepe" });
    const read = await body(await api.call(USER_A, "GET", `/orders/${orderId}/quote`));
    expect(read.saved).toBe(false);
    expect(read.updatedAt).toBeNull();
    const fabric = read.lines.find((line) => line.kind === "main_fabric");
    expect(fabric).toMatchObject({ unitPiastres: 12000, quantityMilli: 0, label: "black crepe" });
    expect(read.lines.some((line) => line.kind === "labour")).toBe(true);
    expect(read.finalPiastres).toBe(read.suggestedPiastres);
  });

  it("applies the final price to the order and writes a price event", async () => {
    const orderId = await newOrder(USER_A);
    await saveBoard(USER_A, orderId, { rounding: "50" });
    const res = await api.call(USER_A, "POST", `/orders/${orderId}/quote/apply`);
    expect(res.status).toBe(200);
    expect((await body(res)).pricePiastres).toBe(785000);
    const events = await body(await api.call(USER_A, "GET", `/orders/${orderId}/events`));
    const price = events.items.find((event) => event.kind === "price");
    expect(price?.data).toEqual({ fromPiastres: 100000, toPiastres: 785000 });
  });

  it("refuses to apply a new price once the client approved the order (a change request is needed)", async () => {
    const orderId = await newOrder(USER_A);
    await saveBoard(USER_A, orderId, { rounding: "50" });
    const link = await body(await api.call(USER_A, "POST", `/orders/${orderId}/approval`));
    const token = (link as unknown as { url: string }).url.split("/a/")[1];
    await api.app.request(`/api/public/approvals/${token}/approve`, {
      method: "POST",
      headers: { "x-real-ip": "quote-approve" },
    });
    const res = await api.call(USER_A, "POST", `/orders/${orderId}/quote/apply`);
    expect(res.status).toBe(422);
    expect((await body(res)).code).toBe("CHANGE_REQUEST_REQUIRED");
  });

  it("refuses to apply a price below what was already paid", async () => {
    const orderId = await newOrder(USER_A);
    await api.call(USER_A, "POST", `/orders/${orderId}/payments`, { amountPiastres: 90000, method: "cash" });
    await saveBoard(USER_A, orderId, { finalPiastres: 50000 });
    const res = await api.call(USER_A, "POST", `/orders/${orderId}/quote/apply`);
    expect(res.status).toBe(422);
    expect((await body(res)).code).toBe("ORDER_PAID_TOO_HIGH");
    const order = await body(await api.call(USER_A, "GET", `/orders/${orderId}`));
    expect(order.pricePiastres).toBe(100000);
  });

  it("answers 404 when applying without a saved quote", async () => {
    const orderId = await newOrder(USER_A);
    expect((await api.call(USER_A, "POST", `/orders/${orderId}/quote/apply`)).status).toBe(404);
  });

  it("hides another workshop's order and refuses bad input", async () => {
    const orderId = await newOrder(USER_A);
    for (const [method, path] of [
      ["GET", `/orders/${orderId}/quote`],
      ["POST", `/orders/${orderId}/quote/apply`],
      ["GET", `/orders/${orderId}/similar-prices`],
    ] as const) {
      expect((await api.call(USER_B, method, path)).status).toBe(404);
    }
    expect((await saveBoard(USER_B, orderId)).status).toBe(404);
    expect((await saveBoard(USER_A, orderId, { marginPercent: 501 })).status).toBe(400);
    expect(
      (await saveBoard(USER_A, orderId, { lines: [{ kind: "overhead", quantityMilli: 1, unitPiastres: 1 }] }))
        .status,
    ).toBe(400);
    expect((await api.call(undefined, "GET", `/orders/${orderId}/quote`)).status).toBe(401);
  });
});

describe("similar prices and the loss list", () => {
  it("lists earlier orders of the same garment with their margin and month, inside 12 months", async () => {
    const first = await newOrder(USER_A, { garmentType: "Abaya", pricePiastres: 783000 });
    await saveBoard(USER_A, first);
    const old = await newOrder(USER_A, { garmentType: "Abaya" });
    const oldRow = api.store.orders.find((row) => row.id === old);
    if (oldRow) oldRow.createdAt = "2020-01-01T10:00:00.000Z";
    await newOrder(USER_A, { garmentType: "Kaftan" });
    const current = await newOrder(USER_A, { garmentType: "Abaya" });
    const list = await body(await api.call(USER_A, "GET", `/orders/${current}/similar-prices`));
    expect(list.items).toHaveLength(1);
    expect(list.items[0]).toMatchObject({ orderId: first, marginPercent: 80 });
    expect(list.items[0]?.month).toMatch(/^\d{4}-\d{2}$/);
    const none = await newOrder(USER_A);
    expect((await body(await api.call(USER_A, "GET", `/orders/${none}/similar-prices`))).items).toEqual([]);
  });

  it("lists delivered orders under 15% margin, and the static path is not read as an id", async () => {
    const tooCheap = await newOrder(USER_A, { pricePiastres: 480000 });
    const fair = await newOrder(USER_A, { pricePiastres: 500250 });
    const open = await newOrder(USER_A, { pricePiastres: 440000 });
    for (const id of [tooCheap, fair, open]) await saveBoard(USER_A, id);
    for (const id of [tooCheap, fair]) {
      await api.call(USER_A, "POST", `/orders/${id}/stage`, { stage: "delivered" });
    }
    const res = await api.call(USER_A, "GET", "/orders/loss-list");
    expect(res.status).toBe(200);
    const ids = (await body(res)).items.map((item) => item.orderId);
    expect(ids).toContain(tooCheap);
    expect(ids).not.toContain(fair);
    expect(ids).not.toContain(open);
    const other = await body(await api.call(USER_B, "GET", "/orders/loss-list"));
    expect(other.items).toEqual([]);
  });
});

describe("price templates API", () => {
  it("creates, lists and deletes a template of the caller only", async () => {
    const created = await api.call(USER_A, "POST", "/price-templates", {
      name: "Abaya, standard",
      garmentType: "Abaya",
      lines: BOARD_LINES,
      marginPercent: 80,
    });
    expect(created.status).toBe(201);
    const id = (await body(created)).id;
    expect((await body(await api.call(USER_A, "GET", "/price-templates"))).items.map((t) => t.id)).toContain(
      id,
    );
    expect((await body(await api.call(USER_B, "GET", "/price-templates"))).items).toEqual([]);
    expect((await api.call(USER_B, "DELETE", `/price-templates/${id}`)).status).toBe(404);
    expect((await api.call(USER_A, "DELETE", `/price-templates/${id}`)).status).toBe(204);
    expect((await api.call(USER_A, "DELETE", `/price-templates/${id}`)).status).toBe(404);
  });

  it("refuses a template without a name", async () => {
    const res = await api.call(USER_A, "POST", "/price-templates", {
      name: " ",
      lines: [],
      marginPercent: 10,
    });
    expect(res.status).toBe(400);
  });
});
