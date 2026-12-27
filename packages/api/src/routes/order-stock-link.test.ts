import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

/** Loose shape of the JSON bodies these tests read. */
interface Json {
  [key: string]: unknown;
  id: string;
  code?: string;
  fabricItemId?: string | null;
  liningItemId?: string | null;
  fabricNote?: string | null;
  url?: string;
  lines?: { kind: string; unitPiastres: number }[];
}

let api: MemoryApp;
let clientId: string;

/**
 * Calls the API and parses the JSON body.
 *
 * @param user - Who calls.
 * @param method - HTTP method.
 * @param path - Path under /api.
 * @param payload - Optional body.
 * @returns The status and the body.
 */
async function send(
  user: string,
  method: string,
  path: string,
  payload?: unknown,
): Promise<{ status: number; json: Json }> {
  const res = await api.call(user, method, path, payload);
  const text = await res.text();
  return { status: res.status, json: (text ? JSON.parse(text) : {}) as Json };
}

/**
 * Adds a stock item for a workshop.
 *
 * @param user - The workshop.
 * @param fields - Item fields.
 * @returns The item id.
 */
async function addItem(user: string, fields: Record<string, unknown>): Promise<string> {
  return (await send(user, "POST", "/stock", { unit: "cm", ...fields })).json.id;
}

/**
 * Makes an order of workshop A.
 *
 * @param fields - Extra order fields.
 * @returns The response.
 */
const makeOrder = (fields: Record<string, unknown> = {}) =>
  send(USER_A, "POST", "/orders", { clientId, title: "Dress", ...fields });

beforeEach(async () => {
  api = await createMemoryApp({ appUrl: "https://tafsila.test" });
  clientId = (await send(USER_A, "POST", "/clients", { name: "Mona" })).json.id;
});

describe("order stock link on create", () => {
  it("stores and returns the picked item next to the text", async () => {
    const item = await addItem(USER_A, { kind: "fabric", name: "Satin", colour: "Navy" });
    const { status, json } = await makeOrder({ fabricNote: "Satin · Navy", fabricItemId: item });
    expect(status).toBe(201);
    expect(json).toMatchObject({ fabricNote: "Satin · Navy", fabricItemId: item, liningItemId: null });
  });

  it("keeps an older body without ids working", async () => {
    const { json } = await makeOrder({ fabricNote: "Black satin" });
    expect(json).toMatchObject({ fabricItemId: null, liningItemId: null });
  });

  it("refuses an item id without its note", async () => {
    const item = await addItem(USER_A, { kind: "fabric", name: "Satin" });
    expect((await makeOrder({ fabricItemId: item })).status).toBe(400);
  });

  it("answers 404 for another workshop's item", async () => {
    const theirs = await addItem(USER_B, { kind: "fabric", name: "Theirs" });
    const { status, json } = await makeOrder({ fabricNote: "Theirs", fabricItemId: theirs });
    expect(status).toBe(404);
    expect(json.code).toBe("STOCK_ITEM_NOT_FOUND");
  });

  it("refuses an archived item as a new link", async () => {
    const item = await addItem(USER_A, { kind: "fabric", name: "Old" });
    await send(USER_A, "PATCH", `/stock/${item}`, { archived: true });
    const { status, json } = await makeOrder({ fabricNote: "Old", fabricItemId: item });
    expect(status).toBe(409);
    expect(json.code).toBe("STOCK_ITEM_ARCHIVED");
  });

  it("refuses a lining as the fabric", async () => {
    const lining = await addItem(USER_A, { kind: "lining", name: "Cotton" });
    expect((await makeOrder({ fabricNote: "Cotton", fabricItemId: lining })).status).toBe(400);
  });
});

describe("order stock link on edit", () => {
  let item: string;
  let orderId: string;

  beforeEach(async () => {
    item = await addItem(USER_A, { kind: "fabric", name: "Satin", colour: "Navy" });
    orderId = (await makeOrder({ fabricNote: "Satin · Navy", fabricItemId: item })).json.id;
  });

  it("clears the link when the text changes without an id", async () => {
    const { json } = await send(USER_A, "PATCH", `/orders/${orderId}`, { fabricNote: "Plain cotton" });
    expect(json).toMatchObject({ fabricNote: "Plain cotton", fabricItemId: null });
  });

  it("clears the link when the note is cleared", async () => {
    const { json } = await send(USER_A, "PATCH", `/orders/${orderId}`, { fabricNote: null });
    expect(json).toMatchObject({ fabricNote: null, fabricItemId: null });
  });

  it("leaves the link when the same text is sent again", async () => {
    const { json } = await send(USER_A, "PATCH", `/orders/${orderId}`, { fabricNote: "Satin · Navy" });
    expect(json.fabricItemId).toBe(item);
  });

  it("leaves the link when the edit does not touch the note", async () => {
    const { json } = await send(USER_A, "PATCH", `/orders/${orderId}`, { title: "New title" });
    expect(json.fabricItemId).toBe(item);
  });

  it("accepts an unchanged link after the item was archived", async () => {
    await send(USER_A, "PATCH", `/stock/${item}`, { archived: true });
    const { status, json } = await send(USER_A, "PATCH", `/orders/${orderId}`, {
      title: "Again",
      fabricNote: "Satin · Navy",
      fabricItemId: item,
    });
    expect(status).toBe(200);
    expect(json.fabricItemId).toBe(item);
  });

  it("links another item together with its note", async () => {
    const other = await addItem(USER_A, { kind: "fabric", name: "Crepe" });
    const { json } = await send(USER_A, "PATCH", `/orders/${orderId}`, {
      fabricNote: "Crepe",
      fabricItemId: other,
    });
    expect(json).toMatchObject({ fabricNote: "Crepe", fabricItemId: other });
  });

  it("refuses an item id while the note ends up empty", async () => {
    const other = await addItem(USER_A, { kind: "fabric", name: "Crepe" });
    const res = await send(USER_A, "PATCH", `/orders/${orderId}`, { fabricNote: null, fabricItemId: other });
    expect(res.status).toBe(400);
  });

  it("answers 404 for another workshop's item", async () => {
    const theirs = await addItem(USER_B, { kind: "fabric", name: "Theirs" });
    const res = await send(USER_A, "PATCH", `/orders/${orderId}`, {
      fabricNote: "Theirs",
      fabricItemId: theirs,
    });
    expect(res.status).toBe(404);
  });

  it("does not deduct anything from the stock", async () => {
    const before = (await send(USER_A, "GET", "/stock")).json;
    await send(USER_A, "PATCH", `/orders/${orderId}`, { title: "x" });
    expect((await send(USER_A, "GET", "/stock")).json).toEqual(before);
  });

  it("reads null again once the item is deleted", async () => {
    await send(USER_A, "DELETE", `/stock/${item}`);
    expect((await send(USER_A, "GET", `/orders/${orderId}`)).json).toMatchObject({
      fabricNote: "Satin · Navy",
      fabricItemId: null,
    });
  });
});

describe("order stock link in a change request", () => {
  /**
   * Makes an order the client approved.
   *
   * @param fields - Extra order fields.
   * @returns The order id.
   */
  async function approvedOrder(fields: Record<string, unknown>): Promise<string> {
    const id = (await makeOrder(fields)).json.id;
    const link = (await send(USER_A, "POST", `/orders/${id}/approval`)).json;
    const token = (link.url ?? "").split("/a/")[1] ?? "";
    await api.app.request(`/api/public/approvals/${token}/approve`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "ip-link" },
    });
    return id;
  }

  it("sets the link with the new text, and clears it when the text comes without an id", async () => {
    const satin = await addItem(USER_A, { kind: "fabric", name: "Satin" });
    const id = await approvedOrder({ fabricNote: "Old" });
    const set = await send(USER_A, "POST", `/orders/${id}/change-requests`, {
      reason: "New fabric",
      changes: { fabricNote: "Satin", fabricItemId: satin },
    });
    expect(set.status).toBe(201);
    expect((await send(USER_A, "GET", `/orders/${id}`)).json).toMatchObject({ fabricItemId: satin });
    await api.app.request(`/api/public/approvals/${(set.json.url ?? "").split("/a/")[1]}/approve`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "ip-link-2" },
    });
    await send(USER_A, "POST", `/orders/${id}/change-requests`, {
      reason: "By hand",
      changes: { fabricNote: "Cotton" },
    });
    expect((await send(USER_A, "GET", `/orders/${id}`)).json).toMatchObject({
      fabricNote: "Cotton",
      fabricItemId: null,
    });
  });

  it("refuses an id without its note and another workshop's item", async () => {
    const id = await approvedOrder({ fabricNote: "Old" });
    const theirs = await addItem(USER_B, { kind: "fabric", name: "Theirs" });
    const alone = await send(USER_A, "POST", `/orders/${id}/change-requests`, {
      reason: "x",
      changes: { pricePiastres: 1, fabricItemId: theirs },
    });
    expect(alone.status).toBe(400);
    const foreign = await send(USER_A, "POST", `/orders/${id}/change-requests`, {
      reason: "x",
      changes: { fabricNote: "Theirs", fabricItemId: theirs },
    });
    expect(foreign.status).toBe(404);
  });

  it("never shows the item id on the client's page", async () => {
    const satin = await addItem(USER_A, { kind: "fabric", name: "Satin" });
    const id = (await makeOrder({ fabricNote: "Satin", fabricItemId: satin })).json.id;
    const link = (await send(USER_A, "POST", `/orders/${id}/approval`)).json;
    const token = (link.url ?? "").split("/a/")[1] ?? "";
    const text = await (
      await api.app.request(`/api/public/approvals/${token}`, { headers: { "x-real-ip": "ip-read" } })
    ).text();
    expect(text).not.toContain(satin);
  });
});

describe("pricing prefill with a linked item", () => {
  it("takes the cost of the linked item, not of another colour of the same fabric", async () => {
    await addItem(USER_A, { kind: "fabric", name: "Satin", colour: "Red", costPiastres: 9000 });
    const navy = await addItem(USER_A, {
      kind: "fabric",
      name: "Satin",
      colour: "Navy",
      costPiastres: 15000,
    });
    const id = (await makeOrder({ fabricNote: "Satin · Navy", fabricItemId: navy })).json.id;
    const quote = (await send(USER_A, "GET", `/orders/${id}/quote`)).json;
    expect(quote.lines?.find((line) => line.kind === "main_fabric")?.unitPiastres).toBe(15000);
  });

  it("matches a typed label when no item is linked", async () => {
    await addItem(USER_A, { kind: "fabric", name: "Satin", colour: "Navy", costPiastres: 15000 });
    const id = (await makeOrder({ fabricNote: "Satin · Navy" })).json.id;
    const quote = (await send(USER_A, "GET", `/orders/${id}/quote`)).json;
    expect(quote.lines?.find((line) => line.kind === "main_fabric")?.unitPiastres).toBe(15000);
  });
});
