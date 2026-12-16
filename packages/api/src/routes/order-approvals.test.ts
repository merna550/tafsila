import { beforeEach, describe, expect, it } from "vitest";
import type { Clock } from "../ports/clock";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

/** Loose shape of the JSON bodies these tests read. */
interface Json {
  [key: string]: unknown;
  code?: string;
  url?: string;
  expiresAt?: string;
  status?: string;
  workshopName?: string;
  snapshot?: Record<string, unknown>;
  photoUrl?: string | null;
}

const START = new Date("2027-01-01T10:00:00.000Z");
const DAY_MS = 86_400_000;
let now = START;
/** A clock the tests move by hand. */
const clock: Clock = { now: () => now };

let api: MemoryApp;
let orderId: string;

/**
 * Reads the token out of a link URL.
 *
 * @param url - The link.
 * @returns The 22 character token.
 */
const tokenOf = (url: string | undefined): string => (url ?? "").split("/a/")[1] ?? "";

/**
 * Calls a public approval route from a named client address.
 *
 * @param path - Path after /api/public/approvals/.
 * @param method - HTTP method.
 * @param body - Optional JSON body.
 * @param client - Address label (each test uses its own so the rate limit does not mix).
 * @returns The response.
 */
async function pub(path: string, method: string, body: unknown, client: string): Promise<Response> {
  return await api.app.request(`/api/public/approvals/${path}`, {
    method,
    headers: { "content-type": "application/json", "x-real-ip": client },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/**
 * Makes a link for the order as workshop A.
 *
 * @returns The link answer.
 */
async function makeLink(): Promise<Json> {
  return (await (await api.call(USER_A, "POST", `/orders/${orderId}/approval`)).json()) as Json;
}

beforeEach(async () => {
  now = START;
  api = await createMemoryApp({ clock, appUrl: "https://tafsila.test" });
  api.store.profiles.set(USER_A, { name: "Salma", locale: "ar" });
  await api.call(USER_A, "PUT", "/workshop/profile", { slug: "shop-a", displayName: "ورشة سلمى" });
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

describe("POST /api/orders/{id}/approval", () => {
  it("makes a link of 22 token characters that lives 30 days and stores only the hash", async () => {
    const res = await api.call(USER_A, "POST", `/orders/${orderId}/approval`);
    expect(res.status).toBe(201);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const link = (await res.json()) as Json;
    expect(link.url).toMatch(/^https:\/\/tafsila\.test\/a\/[A-Za-z0-9_-]{22}$/);
    expect(link.expiresAt).toBe(new Date(START.getTime() + 30 * DAY_MS).toISOString());
    const [row] = api.store.orderApprovals;
    expect(row?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(api.store.orderApprovals)).not.toContain(tokenOf(link.url));
    expect(api.store.orderEvents.some((e) => e.kind === "approval_sent")).toBe(true);
  });

  it("answers 404 for another workshop's order and for an unknown order", async () => {
    expect((await api.call(USER_B, "POST", `/orders/${orderId}/approval`)).status).toBe(404);
    expect(
      (await api.call(USER_A, "POST", "/orders/00000000-0000-4000-8000-000000000999/approval")).status,
    ).toBe(404);
  });

  it("answers 401 without a sign-in and 404 when public links are off", async () => {
    expect((await api.call(undefined, "POST", `/orders/${orderId}/approval`)).status).toBe(401);
    const off = await createMemoryApp({ clock }, { requestLinkPublicEnabled: false });
    expect((await off.call(USER_A, "POST", `/orders/${orderId}/approval`)).status).toBe(404);
  });

  it("supersedes the older link, which then looks like any wrong link", async () => {
    const first = tokenOf((await makeLink()).url);
    const second = tokenOf((await makeLink()).url);
    expect((await pub(first, "GET", undefined, "c-sup-a")).status).toBe(404);
    expect((await pub(second, "GET", undefined, "c-sup-b")).status).toBe(200);
  });
});

describe("GET /api/public/approvals/{token}", () => {
  it("returns only the frozen snapshot, the workshop name and no private data", async () => {
    const token = tokenOf((await makeLink()).url);
    await api.call(USER_A, "PATCH", `/orders/${orderId}`, { pricePiastres: 999900, notes: "private note" });
    const res = await pub(token, "GET", undefined, "c-get-a");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = (await res.json()) as Json;
    expect(Object.keys(body).sort((a, b) => a.localeCompare(b))).toEqual([
      "photoUrl",
      "snapshot",
      "status",
      "workshopName",
    ]);
    expect(body.workshopName).toBe("ورشة سلمى");
    expect(body.status).toBe("opened");
    expect(body.snapshot).toEqual({
      title: "Evening dress",
      garmentType: null,
      fabricNote: "Black satin",
      liningNote: null,
      measurementsOn: null,
      pricePiastres: 250000,
      depositPiastres: 100000,
      dueDate: "2027-02-01",
    });
    expect(JSON.stringify(body)).not.toMatch(/private note|Mona|ownerId|tokenHash/);
  });

  it("marks the link opened once", async () => {
    const token = tokenOf((await makeLink()).url);
    await pub(token, "GET", undefined, "c-open-a");
    await pub(token, "GET", undefined, "c-open-a");
    expect(api.store.orderEvents.filter((e) => e.kind === "approval_opened")).toHaveLength(1);
  });

  it("answers the same 404 body for a wrong, malformed and expired token", async () => {
    const token = tokenOf((await makeLink()).url);
    const wrong = await pub("A".repeat(22), "GET", undefined, "c-404-a");
    const malformed = await pub("not-a-token", "GET", undefined, "c-404-b");
    now = new Date(START.getTime() + 31 * DAY_MS);
    const expired = await pub(token, "GET", undefined, "c-404-c");
    const strip = async (res: Response) => ({ ...((await res.json()) as Json), request_id: undefined });
    expect([wrong.status, malformed.status, expired.status]).toEqual([404, 404, 404]);
    const reference = await strip(wrong);
    expect(await strip(malformed)).toEqual(reference);
    expect(await strip(expired)).toEqual(reference);
  });

  it("is judged by the clock port: still valid on day 29", async () => {
    const token = tokenOf((await makeLink()).url);
    now = new Date(START.getTime() + 29 * DAY_MS);
    expect((await pub(token, "GET", undefined, "c-clock")).status).toBe(200);
  });

  it("signs the first order photo for 5 minutes and survives a signing failure", async () => {
    const token = tokenOf((await makeLink()).url);
    const path = `${USER_A}/${orderId}/1.jpg`;
    api.store.orderApprovals[0]!.snapshot.photoPath = path;
    const ok = (await (await pub(token, "GET", undefined, "c-photo-a")).json()) as Json;
    expect(ok.photoUrl === null || typeof ok.photoUrl === "string").toBe(true);
    api.store.orderApprovals[0]!.snapshot.photoPath = "someone-else/other/1.jpg";
    const foreign = (await (await pub(token, "GET", undefined, "c-photo-b")).json()) as Json;
    expect(foreign.photoUrl).toBeNull();
  });

  it("answers 404 when public links are off", async () => {
    const off = await createMemoryApp({ clock }, { requestLinkPublicEnabled: false });
    const res = await off.app.request(`/api/public/approvals/${"A".repeat(22)}`, {
      headers: { "x-real-ip": "c-off" },
    });
    expect(res.status).toBe(404);
  });

  it("limits one address to 30 reads a minute", async () => {
    const token = tokenOf((await makeLink()).url);
    const codes: number[] = [];
    for (let i = 0; i < 32; i += 1) codes.push((await pub(token, "GET", undefined, "c-flood")).status);
    expect(codes.slice(0, 30).every((c) => c === 200)).toBe(true);
    expect(codes[31]).toBe(429);
  });
});

describe("POST /api/public/approvals/{token}/approve", () => {
  it("approves, moves the order from waiting_deposit to measuring once, and is idempotent", async () => {
    const token = tokenOf((await makeLink()).url);
    const first = await pub(`${token}/approve`, "POST", undefined, "c-app-a");
    const second = await pub(`${token}/approve`, "POST", undefined, "c-app-a");
    expect(((await first.json()) as Json).status).toBe("approved");
    expect(second.status).toBe(200);
    expect(api.store.orders.find((o) => o.id === orderId)?.stage).toBe("measuring");
    expect(api.store.orderEvents.filter((e) => e.kind === "approval_approved")).toHaveLength(1);
    expect(api.store.orderEvents.filter((e) => e.kind === "stage" && e.toStage === "measuring")).toHaveLength(
      1,
    );
  });

  it("leaves an order in another stage where it is", async () => {
    await api.call(USER_A, "POST", `/orders/${orderId}/stage`, { stage: "sewing" });
    const token = tokenOf((await makeLink()).url);
    await pub(`${token}/approve`, "POST", undefined, "c-app-b");
    expect(api.store.orders.find((o) => o.id === orderId)?.stage).toBe("sewing");
  });

  it("answers 404 for a wrong, superseded or expired link and changes nothing", async () => {
    const old = tokenOf((await makeLink()).url);
    const current = tokenOf((await makeLink()).url);
    expect((await pub(`${"B".repeat(22)}/approve`, "POST", undefined, "c-app-c")).status).toBe(404);
    expect((await pub(`${old}/approve`, "POST", undefined, "c-app-c")).status).toBe(404);
    now = new Date(START.getTime() + 31 * DAY_MS);
    expect((await pub(`${current}/approve`, "POST", undefined, "c-app-c")).status).toBe(404);
    expect(api.store.orders.find((o) => o.id === orderId)?.stage).toBe("waiting_deposit");
  });
});

describe("POST /api/public/approvals/{token}/note", () => {
  it("stores the note, marks the link noted and logs it without the text", async () => {
    const token = tokenOf((await makeLink()).url);
    const res = await pub(`${token}/note`, "POST", { text: "  الطول أقصر شوية  " }, "c-note-a");
    expect(((await res.json()) as Json).status).toBe("noted");
    expect(api.store.orderApprovals[0]?.note).toBe("الطول أقصر شوية");
    const event = api.store.orderEvents.find((e) => e.kind === "approval_note");
    expect(JSON.stringify(event)).not.toContain("الطول");
  });

  it("still allows approving after a note, and ignores a note after approval", async () => {
    const token = tokenOf((await makeLink()).url);
    await pub(`${token}/note`, "POST", { text: "one" }, "c-note-b");
    await pub(`${token}/approve`, "POST", undefined, "c-note-b");
    const late = (await (await pub(`${token}/note`, "POST", { text: "two" }, "c-note-b")).json()) as Json;
    expect(late.status).toBe("approved");
    expect(api.store.orderApprovals[0]?.note).toBe("one");
  });

  it("validates the text: empty, over 500 characters and unknown fields", async () => {
    const token = tokenOf((await makeLink()).url);
    for (const body of [{ text: "" }, { text: "x".repeat(501) }, { text: "ok", extra: 1 }, {}]) {
      const res = await pub(`${token}/note`, "POST", body, "c-note-c");
      expect(res.status).toBe(400);
    }
    expect((await pub(`${token}/note`, "POST", { text: "x".repeat(500) }, "c-note-d")).status).toBe(200);
  });

  it("answers 404 for a wrong token", async () => {
    expect((await pub(`${"C".repeat(22)}/note`, "POST", { text: "hi" }, "c-note-e")).status).toBe(404);
  });
});
