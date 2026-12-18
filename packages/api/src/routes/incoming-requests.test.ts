import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

const DAY_MS = 86_400_000;
const REQUEST = "00000000-0000-4000-8000-0000000000f1";
const OTHER = "00000000-0000-4000-8000-0000000000f2";
const PHONE = "+201001234567";

let api: MemoryApp;
beforeEach(async () => {
  api = await createMemoryApp();
});

/**
 * Stores one request row for an owner, with its photo objects uploaded.
 *
 * @param id - Request id.
 * @param extra - Fields to change.
 */
function addRequest(id: string, extra: Partial<MemoryApp["store"]["incomingRequests"][number]> = {}): void {
  const ownerId = extra.ownerId ?? USER_A;
  const photoPaths = [`${ownerId}/${id}/1.jpg`, `${ownerId}/${id}/2.png`];
  for (const path of photoPaths) api.requestPhotos.put(path);
  api.store.incomingRequests.push({
    id,
    ownerId,
    name: "Mona",
    phone: PHONE,
    piece: "Black abaya",
    note: "Embroidery please",
    neededBy: "2027-01-15",
    measurements: { bust: 905, waist: 700 },
    photoPaths,
    status: "new",
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 30 * DAY_MS).toISOString(),
    ...extra,
  });
}

/** Body of the list answer. */
type Listed = {
  items: { id: string; photos: { index: number; signedUrl: string }[]; status: string }[];
  total: number;
  newCount: number;
};

describe("GET /requests", () => {
  it("answers 401 without a token", async () => {
    expect((await api.call(undefined, "GET", "/requests")).status).toBe(401);
  });

  it("lists new requests newest first with signed photo URLs, never a storage path, and counts the new ones", async () => {
    addRequest(REQUEST, { createdAt: "2026-12-01T00:00:00.000Z" });
    addRequest(OTHER, { createdAt: "2026-12-02T00:00:00.000Z", status: "declined" });
    addRequest("00000000-0000-4000-8000-0000000000f3", { ownerId: USER_B });
    const res = await api.call(USER_A, "GET", "/requests?status=all");
    expect(res.status).toBe(200);
    const body = (await res.json()) as Listed;
    expect(body.items.map((r) => r.id)).toEqual([OTHER, REQUEST]);
    expect(body.newCount).toBe(1);
    expect(body.items[1]?.photos.map((p) => p.index)).toEqual([0, 1]);
    expect(body.items[1]?.photos[0]?.signedUrl).toContain("expires=300");
    expect(JSON.stringify(body)).not.toMatch(/photoPaths|photo_paths|ownerId|owner_id/);
  });

  it("shows only new, unexpired requests by default", async () => {
    addRequest(REQUEST);
    addRequest(OTHER, { expiresAt: new Date(Date.now() - DAY_MS).toISOString() });
    const body = (await (await api.call(USER_A, "GET", "/requests")).json()) as Listed;
    expect(body.items.map((r) => r.id)).toEqual([REQUEST]);
    expect(body.newCount).toBe(1);
  });

  it("refuses an unknown query field", async () => {
    expect((await api.call(USER_A, "GET", "/requests?status=nope")).status).toBe(400);
  });
});

describe("POST /requests/{id}/accept", () => {
  const accept = { pricePiastres: 150_000, depositPaidPiastres: 50_000 };

  it("answers 401 without a token and 404 for another owner's request", async () => {
    addRequest(REQUEST, { ownerId: USER_B });
    expect((await api.call(undefined, "POST", `/requests/${REQUEST}/accept`, accept)).status).toBe(401);
    expect((await api.call(USER_A, "POST", `/requests/${REQUEST}/accept`, accept)).status).toBe(404);
  });

  it("creates the client and the order in waiting for deposit with the deposit as a payment and the photos", async () => {
    addRequest(REQUEST);
    const res = await api.call(USER_A, "POST", `/requests/${REQUEST}/accept`, accept);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      orderId: string;
      clientId: string;
      clientCreated: boolean;
      photosCopied: boolean;
    };
    expect(body).toMatchObject({ clientCreated: true, photosCopied: true });
    const order = (await (await api.call(USER_A, "GET", `/orders/${body.orderId}`)).json()) as Record<
      string,
      unknown
    >;
    expect(order).toMatchObject({
      stage: "waiting_deposit",
      title: "Black abaya",
      pricePiastres: 150_000,
      paidPiastres: 50_000,
      dueDate: "2027-01-15",
      clientName: "Mona",
    });
    expect(String(order.notes)).toContain("Embroidery please");
    expect(String(order.notes)).toContain("bust 90.5, waist 70");
    const photos = (await (await api.call(USER_A, "GET", `/orders/${body.orderId}/photos`)).json()) as {
      photos: unknown[];
    };
    expect(photos.photos).toHaveLength(2);
    expect(api.requestPhotos.objects.has(`${USER_A}/${REQUEST}/1.jpg`)).toBe(false);
    expect(api.store.clients).toHaveLength(1);
  });

  it("reuses the client with the same phone", async () => {
    await api.call(USER_A, "POST", "/clients", { name: "Mona K", phone: PHONE });
    addRequest(REQUEST);
    const body = (await (await api.call(USER_A, "POST", `/requests/${REQUEST}/accept`, accept)).json()) as {
      clientCreated: boolean;
    };
    expect(body.clientCreated).toBe(false);
    expect(api.store.clients).toHaveLength(1);
  });

  it("refuses a second accept and an accept after a decline with 409", async () => {
    addRequest(REQUEST);
    addRequest(OTHER);
    expect((await api.call(USER_A, "POST", `/requests/${REQUEST}/accept`, accept)).status).toBe(200);
    const again = await api.call(USER_A, "POST", `/requests/${REQUEST}/accept`, accept);
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ code: "REQUEST_ALREADY_HANDLED" });
    await api.call(USER_A, "POST", `/requests/${OTHER}/decline`);
    expect((await api.call(USER_A, "POST", `/requests/${OTHER}/accept`, accept)).status).toBe(409);
    expect(api.store.orders).toHaveLength(1);
  });

  it("refuses a deposit above the price and an unknown field", async () => {
    addRequest(REQUEST);
    expect(
      (
        await api.call(USER_A, "POST", `/requests/${REQUEST}/accept`, {
          pricePiastres: 100,
          depositPaidPiastres: 200,
        })
      ).status,
    ).toBe(400);
    expect(
      (await api.call(USER_A, "POST", `/requests/${REQUEST}/accept`, { pricePiastres: 100, ownerId: USER_B }))
        .status,
    ).toBe(400);
    expect(api.store.orders).toHaveLength(0);
  });

  it("keeps the order and says the photos did not come when a copy fails", async () => {
    addRequest(REQUEST);
    api.requestPhotos.objects.delete(`${USER_A}/${REQUEST}/2.png`);
    const body = (await (await api.call(USER_A, "POST", `/requests/${REQUEST}/accept`, accept)).json()) as {
      photosCopied: boolean;
    };
    expect(body.photosCopied).toBe(false);
    expect(api.store.orders).toHaveLength(1);
    expect(api.store.incomingRequests[0]?.status).toBe("accepted");
  });
});

describe("POST /requests/{id}/decline", () => {
  it("declines a new request (204), keeps its photos, and refuses it twice (409)", async () => {
    addRequest(REQUEST);
    expect((await api.call(USER_A, "POST", `/requests/${REQUEST}/decline`)).status).toBe(204);
    expect(api.store.incomingRequests[0]?.status).toBe("declined");
    expect(api.requestPhotos.objects.has(`${USER_A}/${REQUEST}/1.jpg`)).toBe(true);
    expect((await api.call(USER_A, "POST", `/requests/${REQUEST}/decline`)).status).toBe(409);
  });

  it("answers 401 without a token and 404 for another owner's request", async () => {
    addRequest(REQUEST, { ownerId: USER_B });
    expect((await api.call(undefined, "POST", `/requests/${REQUEST}/decline`)).status).toBe(401);
    expect((await api.call(USER_A, "POST", `/requests/${REQUEST}/decline`)).status).toBe(404);
  });
});
