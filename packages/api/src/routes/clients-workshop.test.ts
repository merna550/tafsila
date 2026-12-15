import { sizeM } from "@tafsila/test-fixtures";
import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

/** Loose shape of the JSON bodies these tests read. */
interface Json {
  id: string;
  code: string;
  phone: string | null;
  tags: string[];
  message_ar: string;
  message_en: string;
  total: number;
  items: {
    id: string;
    name: string;
    summary: {
      ordersCount: number;
      balancePiastres: number;
      lastOrder: { id: string; stage: string } | null;
    };
  }[];
}

const DAY_MS = 86_400_000;

let api: MemoryApp;
beforeEach(async () => {
  api = await createMemoryApp();
});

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
 * Creates a client and returns her body.
 *
 * @param userId - The owner.
 * @param fields - Client fields.
 * @returns The created client.
 */
async function newClient(userId: string, fields: Record<string, unknown>): Promise<Json> {
  const res = await api.call(userId, "POST", "/clients", fields);
  expect(res.status).toBe(201);
  return body(res);
}

/**
 * Lists the names the caller gets for a query string.
 *
 * @param query - Query string including `?`.
 * @returns Client names.
 */
async function names(query: string): Promise<string[]> {
  const page = await body(await api.call(USER_A, "GET", `/clients${query}`));
  return page.items.map((item) => item.name);
}

/**
 * Adds an order to a client.
 *
 * @param clientId - The client.
 * @param price - Price in piastres.
 * @param paid - Paid in piastres.
 * @param stage - Stage to move the order to, when not the first one.
 * @returns The order id.
 */
async function addOrder(clientId: string, price: number, paid: number, stage?: string): Promise<string> {
  const res = await api.call(USER_A, "POST", "/orders", {
    clientId,
    title: "فستان",
    pricePiastres: price,
    paidPiastres: paid,
  });
  const order = await body(res);
  if (stage) await api.call(USER_A, "POST", `/orders/${order.id}/stage`, { stage });
  return order.id;
}

describe("client phone", () => {
  it("normalises the phone, area and tags on create", async () => {
    const client = await newClient(USER_A, {
      name: "منى",
      phone: "0101 234 5678",
      area: "مدينة نصر",
      tags: ["VIP", "VIP"],
    });
    expect(client).toMatchObject({ phone: "+201012345678", area: "مدينة نصر", tags: ["VIP"] });
  });

  it("refuses an invalid phone with the bilingual message", async () => {
    const res = await api.call(USER_A, "POST", "/clients", { name: "منى", phone: "123" });
    expect(res.status).toBe(422);
    const json = await body(res);
    expect(json).toMatchObject({ code: "CLIENT_PHONE_INVALID" });
    expect(json.message_ar).toBeTruthy();
    expect(json.message_en).toBeTruthy();
    const patch = await api.call(USER_A, "PATCH", `/clients/${(await newClient(USER_A, { name: "x" })).id}`, {
      phone: "02 2345 6789",
    });
    expect(patch.status).toBe(422);
  });

  it("refuses the same number in another form, allows it for another user, and frees it when cleared", async () => {
    const first = await newClient(USER_A, { name: "منى", phone: "0101 234 5678" });
    const dup = await api.call(USER_A, "POST", "/clients", { name: "سلمى", phone: "+20 101 234 5678" });
    expect(dup.status).toBe(409);
    expect(await body(dup)).toMatchObject({ code: "CLIENT_PHONE_TAKEN" });
    expect((await api.call(USER_B, "POST", "/clients", { name: "هالة", phone: "01012345678" })).status).toBe(
      201,
    );

    const cleared = await api.call(USER_A, "PATCH", `/clients/${first.id}`, { phone: null });
    expect(cleared.status).toBe(200);
    expect((await body(cleared)).phone).toBeNull();
    expect((await api.call(USER_A, "POST", "/clients", { name: "سلمى", phone: "01012345678" })).status).toBe(
      201,
    );
  });

  it("clears tags with an empty list and keeps the phone when it is not sent", async () => {
    const client = await newClient(USER_A, { name: "منى", phone: "01012345678", tags: ["VIP"] });
    const res = await body(await api.call(USER_A, "PATCH", `/clients/${client.id}`, { tags: [] }));
    expect(res).toMatchObject({ tags: [], phone: "+201012345678" });
  });

  it("finds a client by phone digits from 4 digits, in Arabic digits too, and searches names only below that", async () => {
    await newClient(USER_A, { name: "منى", phone: "01012345678" });
    await newClient(USER_A, { name: "12 سلمى" });
    expect(await names("?q=1234 5678")).toEqual(["منى"]);
    expect(await names(`?q=${encodeURIComponent("٠١٠١٢٣٤")}`)).toEqual(["منى"]);
    expect(await names("?q=12")).toEqual(["12 سلمى"]);
  });
});

describe("client list summary and filters", () => {
  it("counts orders, sums the balance and picks the newest order", async () => {
    const x = await newClient(USER_A, { name: "X" });
    await addOrder(x.id, 1000, 400, "delivered");
    const newer = await addOrder(x.id, 500, 500, "sewing");
    const paidOnly = await newClient(USER_A, { name: "Paid" });
    await addOrder(paidOnly.id, 700, 700, "delivered");

    const page = await body(await api.call(USER_A, "GET", "/clients"));
    const summary = page.items.find((item) => item.name === "X")?.summary;
    expect(summary).toMatchObject({ ordersCount: 2, balancePiastres: 600 });
    expect(summary?.lastOrder).toMatchObject({ id: newer, stage: "sewing" });

    expect(await names("?filter=open")).toEqual(["X"]);
    expect(await names("?filter=owes")).toEqual(["X"]);
  });

  it("filters old measurements: no set or an old set, not a recent one", async () => {
    const old = await newClient(USER_A, { name: "Old" });
    const recent = await newClient(USER_A, { name: "Recent" });
    await newClient(USER_A, { name: "None" });
    for (const [client, label] of [
      [old, "old"],
      [recent, "recent"],
    ] as const) {
      const res = await api.call(USER_A, "POST", "/measurements", {
        label,
        clientId: client.id,
        measurements: sizeM,
      });
      expect(res.status).toBe(201);
    }
    const stored = api.store.sets.find((set) => set.label === "old");
    if (stored) stored.createdAt = new Date(Date.now() - 181 * DAY_MS).toISOString();
    const fresh = api.store.sets.find((set) => set.label === "recent");
    if (fresh) fresh.createdAt = new Date(Date.now() - 10 * DAY_MS).toISOString();

    expect((await names("?filter=old_measurements")).sort((a, b) => a.localeCompare(b))).toEqual([
      "None",
      "Old",
    ]);
  });

  it("rejects an unknown filter and hides other users' clients", async () => {
    expect((await api.call(USER_A, "GET", "/clients?filter=bogus")).status).toBe(400);
    const mine = await newClient(USER_A, { name: "منى", phone: "01012345678" });
    await addOrder(mine.id, 1000, 0);
    const other = await body(await api.call(USER_B, "GET", "/clients?filter=owes&q=1234"));
    expect(other.total).toBe(0);
    expect((await api.call(USER_B, "GET", `/clients/${mine.id}`)).status).toBe(404);
    expect((await api.call(USER_B, "PATCH", `/clients/${mine.id}`, { area: "x" })).status).toBe(404);
    expect((await api.call(undefined, "GET", "/clients?filter=owes")).status).toBe(401);
  });
});
