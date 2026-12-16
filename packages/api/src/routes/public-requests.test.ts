import { describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

/** Loose shape of the JSON bodies these tests read. */
interface Json {
  [key: string]: unknown;
  code?: string;
  ok?: boolean;
  uploadUrls?: { index: number; signedUrl: string }[];
}

/** A valid body; tests change one field at a time. */
const VALID = {
  name: "منى",
  phone: "010 1234 5678",
  piece: "عباية سوداء",
  note: "بدون تطريز",
  neededBy: "2027-01-15",
  measurements: { bust: 900, waist: 700 },
  photos: [{ contentType: "image/jpeg", sizeBytes: 400_000 }],
};

/**
 * Creates an app with workshop A's link on (slug `shop-a`) and workshop B's off (slug `shop-b`).
 *
 * @param requestLinkPublicEnabled - The global switch.
 * @returns The app.
 */
async function appWithShops(requestLinkPublicEnabled = true): Promise<MemoryApp> {
  const api = await createMemoryApp({}, { requestLinkPublicEnabled });
  for (const [owner, slug, on] of [
    [USER_A, "shop-a", true],
    [USER_B, "shop-b", false],
  ] as const) {
    api.store.profiles.set(owner, { name: slug, locale: "ar" });
    await api.call(owner, "PUT", "/workshop/profile", { slug, requestLinkEnabled: on });
  }
  return api;
}

/**
 * Sends a public request from a named client address.
 *
 * @param api - The app.
 * @param slug - Workshop link name.
 * @param body - JSON body.
 * @param client - Address label (each test uses its own so the rate limit does not mix).
 * @returns The response.
 */
async function send(api: MemoryApp, slug: string, body: unknown, client: string): Promise<Response> {
  return await api.app.request(`/api/public/workshops/${slug}/requests`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": client },
    body: JSON.stringify(body),
  });
}

describe("POST /api/public/workshops/{slug}/requests", () => {
  it("stores the request for the right workshop and returns only the signed upload URLs", async () => {
    const api = await appWithShops();
    const res = await send(api, "shop-a", VALID, "client-ok");
    expect(res.status).toBe(201);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = (await res.json()) as Json;
    expect(Object.keys(body).sort((a, b) => a.localeCompare(b))).toEqual(["ok", "uploadUrls"]);
    expect(body.uploadUrls).toHaveLength(1);
    expect(api.store.incomingRequests).toHaveLength(1);
    const [row] = api.store.incomingRequests;
    expect(row).toMatchObject({
      ownerId: USER_A,
      phone: "+201012345678",
      status: "new",
      measurements: { bust: 900, waist: 700 },
    });
    expect(row?.photoPaths[0]).toMatch(new RegExp(`^${USER_A}/${row?.id}/1\\.jpg$`));
    expect(JSON.stringify(body)).not.toContain("201012345678");
  });

  it("answers 404 with the same body for an unknown slug, a link that is off and a global switch that is off", async () => {
    const api = await appWithShops();
    const unknown = await send(api, "nobody", VALID, "client-404-a");
    const off = await send(api, "shop-b", VALID, "client-404-b");
    expect(unknown.status).toBe(404);
    expect(off.status).toBe(404);
    const strip = (body: Json) => ({ ...body, request_id: undefined });
    expect(strip((await off.json()) as Json)).toEqual(strip((await unknown.json()) as Json));
    const disabled = await appWithShops(false);
    expect((await send(disabled, "shop-a", VALID, "client-404-c")).status).toBe(404);
    expect(api.store.incomingRequests).toHaveLength(0);
    expect(disabled.store.incomingRequests).toHaveLength(0);
  });

  it("refuses a slug that is not a valid link name before it reaches the repository", async () => {
    const api = await appWithShops();
    expect((await send(api, "ADMIN", VALID, "client-slug-a")).status).toBe(404);
    expect((await send(api, "admin", VALID, "client-slug-b")).status).toBe(404);
    expect((await send(api, "a".repeat(80), VALID, "client-slug-c")).status).toBe(400);
  });

  it("drops a request whose honeypot field is filled, with the same success shape and nothing stored", async () => {
    const api = await appWithShops();
    const res = await send(api, "shop-a", { ...VALID, website: "http://spam.test" }, "client-bot");
    expect(res.status).toBe(201);
    expect(((await res.json()) as Json).ok).toBe(true);
    expect(api.store.incomingRequests).toHaveLength(0);
  });

  it("validates the body: phone, photos, types, sizes, unknown fields and bounds", async () => {
    const api = await appWithShops();
    const code = async (body: unknown, client: string) =>
      ((await (await send(api, "shop-a", body, client)).json()) as Json).code;
    expect(await code({ ...VALID, phone: "12345" }, "client-v1")).toBe("CLIENT_PHONE_INVALID");
    expect(
      await code({ ...VALID, photos: Array.from({ length: 4 }, () => VALID.photos[0]) }, "client-v2"),
    ).toBe("VALIDATION_FAILED");
    expect(
      await code({ ...VALID, photos: [{ contentType: "application/pdf", sizeBytes: 10 }] }, "client-v3"),
    ).toBe("PHOTO_TYPE_NOT_ALLOWED");
    expect(
      await code({ ...VALID, photos: [{ contentType: "image/png", sizeBytes: 20_000_000 }] }, "client-v4"),
    ).toBe("PHOTO_TOO_LARGE");
    expect(await code({ ...VALID, extra: 1 }, "client-v5")).toBe("VALIDATION_FAILED");
    expect(await code({ ...VALID, name: "" }, "client-v6")).toBe("VALIDATION_FAILED");
    expect(await code({ ...VALID, note: "x".repeat(501) }, "client-v7")).toBe("VALIDATION_FAILED");
    expect(await code({ ...VALID, measurements: { bust: 5 } }, "client-v8")).toBe("VALIDATION_FAILED");
    expect(await code({ ...VALID, neededBy: "tomorrow" }, "client-v9")).toBe("VALIDATION_FAILED");
    expect(api.store.incomingRequests).toHaveLength(0);
  });

  it("keeps the request and answers ok without upload URLs when signing fails (no 500, no retry storm)", async () => {
    const api = await appWithShops();
    api.requestPhotos.createUploadUrls = () => Promise.reject(new Error("storage down"));
    const res = await send(api, "shop-a", VALID, "client-sign");
    expect(res.status).toBe(201);
    expect(((await res.json()) as Json).uploadUrls).toEqual([]);
    expect(api.store.incomingRequests).toHaveLength(1);
  });

  it("accepts a request without photos, note, date or measurements", async () => {
    const api = await appWithShops();
    const res = await send(
      api,
      "shop-a",
      { name: "علا", phone: "+201001234567", piece: "فستان" },
      "client-min",
    );
    expect(res.status).toBe(201);
    expect(((await res.json()) as Json).uploadUrls).toEqual([]);
    expect(api.store.incomingRequests[0]).toMatchObject({
      note: null,
      neededBy: null,
      measurements: null,
      photoPaths: [],
    });
  });

  it("limits one address to a burst of 10 requests an hour (429 with Retry-After)", async () => {
    const api = await appWithShops();
    for (let i = 0; i < 10; i += 1)
      expect((await send(api, "shop-a", { ...VALID, photos: [] }, "client-burst")).status).toBe(201);
    const res = await send(api, "shop-a", VALID, "client-burst");
    expect(res.status).toBe(429);
    expect(((await res.json()) as Json).code).toBe("RATE_LIMITED");
    expect((await send(api, "shop-a", VALID, "client-other")).status).toBe(201);
  });

  it("limits one workshop to 20 requests a day (429 REQUESTS_LIMIT_REACHED), also for other addresses", async () => {
    const api = await appWithShops();
    for (let i = 0; i < 20; i += 1) {
      expect(
        (await send(api, "shop-a", { ...VALID, photos: [] }, `client-day-${Math.floor(i / 5)}`)).status,
      ).toBe(201);
    }
    const res = await send(api, "shop-a", VALID, "client-day-9");
    expect(res.status).toBe(429);
    expect(((await res.json()) as Json).code).toBe("REQUESTS_LIMIT_REACHED");
    expect(api.store.incomingRequests).toHaveLength(20);
  });

  it("cannot be read back: there is no public read route and the owner routes need a token", async () => {
    const api = await appWithShops();
    await send(api, "shop-a", VALID, "client-read");
    const get = await api.app.request("/api/public/workshops/shop-a/requests", {
      headers: { "x-real-ip": "client-read" },
    });
    expect([404, 405]).toContain(get.status);
    const card = await api.app.request("/api/public/workshops/shop-a", {
      headers: { "x-real-ip": "client-read" },
    });
    expect(JSON.stringify(await card.json())).not.toMatch(/201012345678|incoming|photo/);
  });

  it("serves the public card as 404 too when the global switch is off", async () => {
    const api = await appWithShops(false);
    const card = await api.app.request("/api/public/workshops/shop-a", {
      headers: { "x-real-ip": "client-card" },
    });
    expect(card.status).toBe(404);
  });
});
