import { beforeEach, describe, expect, it } from "vitest";
import type { Clock } from "../ports/clock";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

/** Loose shape of the JSON bodies these tests read. */
interface Json {
  [key: string]: unknown;
  code?: string;
  url?: string;
  status?: string;
  note?: string | null;
  drift?: string[];
  pricePiastres?: number;
  approvalStatus?: string | null;
  items?: { kind: string; data: Record<string, unknown> }[];
}

let now = new Date("2027-01-01T10:00:00.000Z");
/** A clock the tests move by hand. */
const clock: Clock = { now: () => now };

let api: MemoryApp;
let orderId: string;

/**
 * Reads the token out of a link URL.
 *
 * @param url - The link.
 * @returns The token.
 */
const tokenOf = (url: string | undefined): string => (url ?? "").split("/a/")[1] ?? "";

/**
 * Calls a public approval route.
 *
 * @param token - The link's token.
 * @param action - `approve`, `note` or "" (read).
 * @param ip - Client address label (so the rate limit does not mix).
 * @returns The response.
 */
async function pub(token: string, action: string, ip: string): Promise<Response> {
  const path = action ? `${token}/${action}` : token;
  return await api.app.request(`/api/public/approvals/${path}`, {
    method: action ? "POST" : "GET",
    headers: { "content-type": "application/json", "x-real-ip": ip },
    body: action === "note" ? JSON.stringify({ text: "Shorter please" }) : undefined,
  });
}

/**
 * Makes a link for the order and has the client approve it.
 *
 * @returns The token of the approved link.
 */
async function approvedLink(): Promise<string> {
  const link = (await (await api.call(USER_A, "POST", `/orders/${orderId}/approval`)).json()) as Json;
  const token = tokenOf(link.url);
  await pub(token, "approve", "ip-approve");
  return token;
}

/**
 * Sends a change request as workshop A.
 *
 * @param body - The request body.
 * @returns The response.
 */
const request = (body: unknown): Promise<Response> =>
  api.call(USER_A, "POST", `/orders/${orderId}/change-requests`, body);

beforeEach(async () => {
  now = new Date("2027-01-01T10:00:00.000Z");
  api = await createMemoryApp({ clock, appUrl: "https://tafsila.test" });
  const client = (await (await api.call(USER_A, "POST", "/clients", { name: "Mona" })).json()) as {
    id: string;
  };
  const order = (await (
    await api.call(USER_A, "POST", "/orders", {
      clientId: client.id,
      title: "Evening dress",
      pricePiastres: 250000,
      paidPiastres: 100000,
      dueDate: "2027-02-01",
      fabricNote: "Black satin",
    })
  ).json()) as { id: string };
  orderId = order.id;
});

describe("GET /api/orders/{id}/approval", () => {
  it("answers 404 when the order has no link", async () => {
    expect((await api.call(USER_A, "GET", `/orders/${orderId}/approval`)).status).toBe(404);
  });

  it("returns the state, the note and what changed, and never the token or its hash", async () => {
    const link = (await (await api.call(USER_A, "POST", `/orders/${orderId}/approval`)).json()) as Json;
    const token = tokenOf(link.url);
    await pub(token, "", "ip-open");
    await pub(token, "note", "ip-note");
    await api.call(USER_A, "PATCH", `/orders/${orderId}`, { pricePiastres: 260000 });
    const res = await api.call(USER_A, "GET", `/orders/${orderId}/approval`);
    expect(res.status).toBe(200);
    const text = await res.text();
    const body = JSON.parse(text) as Json;
    expect(body).toMatchObject({ status: "noted", note: "Shorter please", drift: ["pricePiastres"] });
    expect(text).not.toContain(token);
    expect(text).not.toContain(api.store.orderApprovals[0]?.tokenHash ?? "missing");
  });

  it("answers 404 to another workshop and 401 without a token", async () => {
    await api.call(USER_A, "POST", `/orders/${orderId}/approval`);
    expect((await api.call(USER_B, "GET", `/orders/${orderId}/approval`)).status).toBe(404);
    const anonymous = await api.app.request(`/api/orders/${orderId}/approval`);
    expect(anonymous.status).toBe(401);
  });
});

describe("approvalStatus on the order", () => {
  it("is null without a link, follows the live link and ignores a superseded one", async () => {
    const get = async (): Promise<Json> =>
      (await (await api.call(USER_A, "GET", `/orders/${orderId}`)).json()) as Json;
    expect((await get()).approvalStatus).toBeNull();
    const token = await approvedLink();
    expect((await get()).approvalStatus).toBe("approved");
    await request({ reason: "New link", changes: { pricePiastres: 260000 } });
    expect((await get()).approvalStatus).toBe("sent");
    expect((await pub(token, "", "ip-old")).status).toBe(404);
    const list = (await (await api.call(USER_A, "GET", "/orders")).json()) as { items: Json[] };
    expect(list.items[0]?.approvalStatus).toBe("sent");
  });
});

describe("POST /api/orders/{id}/change-requests", () => {
  it("answers 409 while the order is not approved", async () => {
    await api.call(USER_A, "POST", `/orders/${orderId}/approval`);
    const res = await request({ reason: "New price", changes: { pricePiastres: 300000 } });
    expect(res.status).toBe(409);
    expect(((await res.json()) as Json).code).toBe("CHANGE_REQUEST_NOT_NEEDED");
  });

  it("applies the change, logs one event with the differences, supersedes the old link and returns a new one", async () => {
    const oldToken = await approvedLink();
    now = new Date("2027-01-02T10:00:00.000Z");
    const res = await request({
      reason: "Client wants white satin",
      changes: { pricePiastres: 300000, dueDate: "2027-02-10", fabricNote: "White satin" },
    });
    expect(res.status).toBe(201);
    const link = (await res.json()) as Json;
    expect(link.status).toBe("sent");
    const newToken = tokenOf(link.url);
    expect(newToken).not.toBe(oldToken);
    expect((await pub(oldToken, "", "ip-old")).status).toBe(404);
    expect((await pub(newToken, "", "ip-new")).status).toBe(200);
    const order = (await (await api.call(USER_A, "GET", `/orders/${orderId}`)).json()) as Json;
    expect(order).toMatchObject({ pricePiastres: 300000, dueDate: "2027-02-10", fabricNote: "White satin" });
    const events = (await (await api.call(USER_A, "GET", `/orders/${orderId}/events`)).json()) as Json;
    const requests = (events.items ?? []).filter((e) => e.kind === "change_request");
    expect(requests).toHaveLength(1);
    expect(requests[0]?.data).toMatchObject({
      reason: "Client wants white satin",
      price: { from: 250000, to: 300000 },
      dueDate: { from: "2027-02-01", to: "2027-02-10" },
      fabric: true,
    });
    expect(JSON.stringify(requests[0]?.data)).not.toContain("White satin");
  });

  it("supersedes again on a second request after the client approved the new link", async () => {
    await approvedLink();
    const first = (await (
      await request({ reason: "One", changes: { pricePiastres: 260000 } })
    ).json()) as Json;
    await pub(tokenOf(first.url), "approve", "ip-second");
    const second = await request({ reason: "Two", changes: { pricePiastres: 270000 } });
    expect(second.status).toBe(201);
    expect((await pub(tokenOf(first.url), "", "ip-first")).status).toBe(404);
  });

  it.each([
    ["empty reason", { reason: "  ", changes: { pricePiastres: 1 } }],
    ["long reason", { reason: "x".repeat(301), changes: { pricePiastres: 1 } }],
    ["no change", { reason: "Why", changes: {} }],
    ["extra key", { reason: "Why", changes: { pricePiastres: 1, title: "No" } }],
    ["extra top key", { reason: "Why", changes: { pricePiastres: 1 }, stage: "ready" }],
  ])("answers 400 for %s", async (_name, body) => {
    await approvedLink();
    expect((await request(body)).status).toBe(400);
  });

  it("refuses a price below what was paid and changes nothing", async () => {
    await approvedLink();
    const res = await request({ reason: "Too low", changes: { pricePiastres: 50000 } });
    expect(res.status).toBe(422);
    expect(((await res.json()) as Json).code).toBe("ORDER_PAID_TOO_HIGH");
  });

  it("answers 404 to another workshop and when public links are off", async () => {
    await approvedLink();
    const other = await api.call(USER_B, "POST", `/orders/${orderId}/change-requests`, {
      reason: "Why",
      changes: { pricePiastres: 300000 },
    });
    expect(other.status).toBe(404);
    const off = await createMemoryApp({ clock, requestLinkPublicEnabled: false });
    const res = await off.call(USER_A, "POST", `/orders/${orderId}/change-requests`, {
      reason: "Why",
      changes: { pricePiastres: 300000 },
    });
    expect(res.status).toBe(404);
  });

  it("answers 401 without a token", async () => {
    const res = await api.app.request(`/api/orders/${orderId}/change-requests`, { method: "POST" });
    expect(res.status).toBe(401);
  });
});

describe("POST /api/orders/{id}/approval after approval", () => {
  it("answers 409 ORDER_ALREADY_APPROVED and keeps the approved link", async () => {
    const token = await approvedLink();
    const res = await api.call(USER_A, "POST", `/orders/${orderId}/approval`);
    expect(res.status).toBe(409);
    expect(((await res.json()) as Json).code).toBe("ORDER_ALREADY_APPROVED");
    expect((await pub(token, "", "ip-kept")).status).toBe(200);
  });
});

describe("PATCH after approval", () => {
  it("keeps the pattern version locked (a fitting changes it through its own path)", async () => {
    await approvedLink();
    const res = await api.call(USER_A, "PATCH", `/orders/${orderId}`, {
      patternVersionId: "00000000-0000-4000-8000-0000000000e1",
    });
    expect(res.status).toBe(422);
    expect(((await res.json()) as Json).code).toBe("CHANGE_REQUEST_REQUIRED");
  });

  it("refuses a locked field with CHANGE_REQUEST_REQUIRED, lets the same value and free fields through", async () => {
    await approvedLink();
    const refused = await api.call(USER_A, "PATCH", `/orders/${orderId}`, { pricePiastres: 260000 });
    expect(refused.status).toBe(422);
    expect(((await refused.json()) as Json).code).toBe("CHANGE_REQUEST_REQUIRED");
    for (const patch of [{ dueDate: "2027-03-01" }, { fabricNote: "Other" }, { liningNote: "Cotton" }]) {
      expect((await api.call(USER_A, "PATCH", `/orders/${orderId}`, patch)).status).toBe(422);
    }
    expect((await api.call(USER_A, "PATCH", `/orders/${orderId}`, { pricePiastres: 250000 })).status).toBe(
      200,
    );
    expect(
      (await api.call(USER_A, "PATCH", `/orders/${orderId}`, { title: "New title", notes: "x" })).status,
    ).toBe(200);
  });

  it("refuses a stock link change on an approved order, lets the same id through", async () => {
    const stock = async (kind: string, name: string): Promise<string> =>
      (
        (await (await api.call(USER_A, "POST", "/stock", { kind, name, unit: "cm" })).json()) as {
          id: string;
        }
      ).id;
    const fabric = await stock("fabric", "Satin");
    const other = await stock("fabric", "Crepe");
    const lining = await stock("lining", "Cotton");
    const linked = await api.call(USER_A, "PATCH", `/orders/${orderId}`, {
      fabricNote: "Satin",
      fabricItemId: fabric,
      liningNote: "Cotton",
      liningItemId: lining,
    });
    expect(linked.status).toBe(200);
    await approvedLink();
    for (const patch of [{ fabricItemId: other }, { liningItemId: null }, { fabricItemId: null }]) {
      const res = await api.call(USER_A, "PATCH", `/orders/${orderId}`, patch);
      expect(res.status).toBe(422);
      expect(((await res.json()) as Json).code).toBe("CHANGE_REQUEST_REQUIRED");
    }
    const same = await api.call(USER_A, "PATCH", `/orders/${orderId}`, { fabricItemId: fabric, title: "T" });
    expect(same.status).toBe(200);
    const after = (await (await api.call(USER_A, "GET", `/orders/${orderId}`)).json()) as Json;
    expect(after.fabricItemId).toBe(fabric);
    expect(after.liningItemId).toBe(lining);
  });

  it("leaves a plain edit before approval alone", async () => {
    await api.call(USER_A, "POST", `/orders/${orderId}/approval`);
    expect((await api.call(USER_A, "PATCH", `/orders/${orderId}`, { pricePiastres: 260000 })).status).toBe(
      200,
    );
  });
});
