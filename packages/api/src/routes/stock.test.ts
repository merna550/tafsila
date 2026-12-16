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
  quantity: number;
  count: number;
  valuePiastres: number | null;
  costPiastres: number | null;
  archivedAt: string | null;
  item: { quantity: number; costPiastres: number | null };
  movement: { kind: string; quantity: number; orderId: string | null; by: string | null };
  items: { id: string; name: string; kind: string; quantity: number }[];
  lowItems: { id: string; name: string }[];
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
 * Creates a stock item for a user.
 *
 * @param userId - The owner.
 * @param extra - Fields added to the default fabric item.
 * @returns The item id.
 */
async function newItem(userId: string, extra: Record<string, unknown> = {}): Promise<string> {
  const res = await api.call(userId, "POST", "/stock", {
    kind: "fabric",
    name: "Crepe",
    unit: "cm",
    ...extra,
  });
  expect(res.status).toBe(201);
  return (await body(res)).id;
}

/**
 * Posts a movement.
 *
 * @param userId - The caller.
 * @param itemId - The item.
 * @param movement - The movement body.
 * @returns The response.
 */
const move = (userId: string, itemId: string, movement: Record<string, unknown>) =>
  api.call(userId, "POST", `/stock/${itemId}/movements`, movement);

describe("stock items and movements", () => {
  it("purchase, use and adjust change the quantity and write one movement each", async () => {
    const id = await newItem(USER_A);
    const bought = await body(
      await move(USER_A, id, { kind: "purchase", quantity: 3000, costPiastres: 12000 }),
    );
    expect(bought.item.quantity).toBe(3000);
    expect(bought.item.costPiastres).toBe(12000);
    expect(bought.movement.by).toBe(USER_A);
    const used = await body(await move(USER_A, id, { kind: "use", quantity: 500 }));
    expect(used.item.quantity).toBe(2500);
    expect(used.movement.quantity).toBe(-500);
    const adjusted = await body(
      await move(USER_A, id, { kind: "adjust", quantity: -100, note: "Counted again" }),
    );
    expect(adjusted.item.quantity).toBe(2400);
    const history = await body(await api.call(USER_A, "GET", `/stock/${id}/movements`));
    expect(history.items).toHaveLength(3);
  });

  it("refuses using more than is held with 409 and keeps the quantity", async () => {
    const id = await newItem(USER_A);
    await move(USER_A, id, { kind: "purchase", quantity: 100 });
    const res = await move(USER_A, id, { kind: "use", quantity: 101 });
    expect(res.status).toBe(409);
    expect((await body(res)).code).toBe("STOCK_NOT_ENOUGH");
    const list = await body(await api.call(USER_A, "GET", "/stock?q=crepe"));
    expect(list.items.find((item) => item.id === id)?.quantity).toBe(100);
  });

  it("links a use to the caller's own order only", async () => {
    const id = await newItem(USER_A);
    await move(USER_A, id, { kind: "purchase", quantity: 1000 });
    const client = await body(await api.call(USER_A, "POST", "/clients", { name: "منى" }));
    const order = await body(
      await api.call(USER_A, "POST", "/orders", { clientId: client.id, title: "فستان", pricePiastres: 1000 }),
    );
    const ok = await body(await move(USER_A, id, { kind: "use", quantity: 200, orderId: order.id }));
    expect(ok.movement.orderId).toBe(order.id);
    const idB = await newItem(USER_B);
    await move(USER_B, idB, { kind: "purchase", quantity: 1000 });
    expect((await move(USER_B, idB, { kind: "use", quantity: 1, orderId: order.id })).status).toBe(404);
  });

  it("lists the uses of an order with the item name, for the owner only", async () => {
    const id = await newItem(USER_A, { name: "Satin", colour: "Navy" });
    await move(USER_A, id, { kind: "purchase", quantity: 1000 });
    const client = await body(await api.call(USER_A, "POST", "/clients", { name: "منى" }));
    const order = await body(
      await api.call(USER_A, "POST", "/orders", { clientId: client.id, title: "فستان", pricePiastres: 1000 }),
    );
    await move(USER_A, id, { kind: "use", quantity: 200, orderId: order.id });
    await move(USER_A, id, { kind: "use", quantity: 50 });
    const uses = (await (await api.call(USER_A, "GET", `/orders/${order.id}/stock-uses`)).json()) as {
      items: { itemName: string; itemColour: string; quantity: number }[];
    };
    expect(uses.items).toHaveLength(1);
    expect(uses.items[0]).toMatchObject({ itemName: "Satin", itemColour: "Navy", quantity: -200 });
    expect((await api.call(USER_B, "GET", `/orders/${order.id}/stock-uses`)).status).toBe(404);
  });

  it("validates movements: an adjust needs a note, a use needs a positive quantity", async () => {
    const id = await newItem(USER_A);
    expect((await move(USER_A, id, { kind: "adjust", quantity: 5 })).status).toBe(400);
    expect((await move(USER_A, id, { kind: "use", quantity: -5 })).status).toBe(400);
  });

  it("deletes an item without movements and refuses one with movements until it is archived", async () => {
    const empty = await newItem(USER_A, { name: "Spare" });
    expect((await api.call(USER_A, "DELETE", `/stock/${empty}`)).status).toBe(204);
    const used = await newItem(USER_A, { name: "Kept" });
    await move(USER_A, used, { kind: "purchase", quantity: 10 });
    const refused = await api.call(USER_A, "DELETE", `/stock/${used}`);
    expect(refused.status).toBe(409);
    expect((await body(refused)).code).toBe("STOCK_ITEM_HAS_MOVEMENTS");
    const archived = await body(await api.call(USER_A, "PATCH", `/stock/${used}`, { archived: true }));
    expect(archived.archivedAt).not.toBeNull();
    expect((await move(USER_A, used, { kind: "purchase", quantity: 1 })).status).toBe(409);
    const hidden = await body(await api.call(USER_A, "GET", "/stock?q=kept"));
    expect(hidden.items).toHaveLength(0);
    const shown = await body(await api.call(USER_A, "GET", "/stock?q=kept&archived=true"));
    expect(shown.items).toHaveLength(1);
  });

  it("filters by kind and search text", async () => {
    await newItem(USER_B, { kind: "lining", name: "Satin lining", colour: "Ivory" });
    await newItem(USER_B, { kind: "accessory", name: "Zip", unit: "piece" });
    const lining = await body(await api.call(USER_B, "GET", "/stock?kind=lining"));
    expect(lining.items.every((item) => item.kind === "lining")).toBe(true);
    const ivory = await body(await api.call(USER_B, "GET", "/stock?q=ivory"));
    expect(ivory.items.map((item) => item.name)).toEqual(["Satin lining"]);
  });
});

describe("stock summary and access", () => {
  it("counts items, lists the low ones and values the stock", async () => {
    const owner = "00000000-0000-4000-8000-0000000000f9";
    const cloth = await newItem(owner, { name: "Cloth", costPiastres: 12000, lowAt: 100 });
    await move(owner, cloth, { kind: "purchase", quantity: 250 });
    const zips = await newItem(owner, {
      name: "Zips",
      kind: "accessory",
      unit: "piece",
      costPiastres: 500,
      lowAt: 10,
    });
    await move(owner, zips, { kind: "purchase", quantity: 8 });
    const summary = await body(await api.call(owner, "GET", "/stock/summary"));
    expect(summary.count).toBe(2);
    expect(summary.lowItems.map((item) => item.name)).toEqual(["Zips"]);
    expect(summary.valuePiastres).toBe(30000 + 4000);
  });

  it("answers 404 for another workshop's item", async () => {
    const id = await newItem(USER_A, { name: "Private" });
    expect((await api.call(USER_B, "PATCH", `/stock/${id}`, { name: "x" })).status).toBe(404);
    expect((await api.call(USER_B, "DELETE", `/stock/${id}`)).status).toBe(404);
    expect((await move(USER_B, id, { kind: "purchase", quantity: 1 })).status).toBe(404);
    expect((await api.call(USER_B, "GET", `/stock/${id}/movements`)).status).toBe(404);
    expect((await api.call(USER_B, "GET", "/stock?q=private")).status).toBe(200);
    const seen = await body(await api.call(USER_B, "GET", "/stock?q=private"));
    expect(seen.items).toHaveLength(0);
  });

  it("needs a signed-in caller", async () => {
    const res = await api.app.request("/api/stock");
    expect(res.status).toBe(401);
  });
});
