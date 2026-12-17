import { beforeAll, describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

let api: MemoryApp;
beforeAll(async () => {
  api = await createMemoryApp();
});

/** Loose shape of the JSON bodies these tests read. */
interface Json {
  [key: string]: unknown;
  code?: string;
  slug?: string;
  displayName?: string;
  slugLocked?: boolean;
  requestLinkEnabled?: boolean;
  deliveredPieces?: number;
  onTimePercent?: number | null;
  clientsCount?: number;
  id?: string;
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
 * Reads the public card as an anonymous visitor.
 *
 * @param slug - The workshop link name.
 * @param ip - Address the request comes from (each test uses its own so the rate limit does not mix).
 * @returns The response.
 */
async function publicRead(slug: string, ip: string): Promise<Response> {
  return await api.app.request(`/api/public/workshops/${slug}`, { headers: { "x-forwarded-for": ip } });
}

describe("workshop profile API", () => {
  it("creates the profile on the first read from the account name and slug generated", async () => {
    api.store.profiles.set(USER_A, { name: "منى", locale: "ar" });
    const res = await api.call(USER_A, "GET", "/workshop/profile");
    expect(res.status).toBe(200);
    const profile = await body(res);
    expect(profile).toMatchObject({ displayName: "منى", requestLinkEnabled: false, overheadPercent: 0 });
    expect(profile.slug).toMatch(/^workshop-[a-f0-9]{8}$/);
    expect(await body(await api.call(USER_A, "GET", "/workshop/profile"))).toEqual(profile);
  });

  it("keeps each workshop's profile to its owner and needs a token", async () => {
    await api.call(USER_A, "PUT", "/workshop/profile", { bio: "A bio" });
    const other = await body(await api.call(USER_B, "GET", "/workshop/profile"));
    expect(other.bio).toBeNull();
    expect((await api.call(undefined, "GET", "/workshop/profile")).status).toBe(401);
    expect((await api.call(undefined, "GET", "/workshop/profile/stats")).status).toBe(401);
  });

  it("changes only the fields sent", async () => {
    const res = await api.call(USER_A, "PUT", "/workshop/profile", {
      bio: "عبايات",
      specialties: ["عبايات", "فساتين"],
      priceMinPiastres: 50000,
      priceMaxPiastres: 400000,
      overheadPercent: 10,
    });
    expect(res.status).toBe(200);
    expect(await body(res)).toMatchObject({ bio: "عبايات", overheadPercent: 10, displayName: "منى" });
  });

  it("refuses a minimum above its maximum with the field named", async () => {
    const res = await api.call(USER_A, "PUT", "/workshop/profile", { leadDaysMin: 20, leadDaysMax: 5 });
    expect(res.status).toBe(400);
    expect(JSON.stringify(await body(res))).toContain("leadDaysMax");
  });

  it.each(["admin", "ab", "Has Space", "x".repeat(31)])(
    "answers 422 WORKSHOP_SLUG_INVALID for %s",
    async (slug) => {
      const res = await api.call(USER_A, "PUT", "/workshop/profile", { slug });
      expect(res.status).toBe(422);
      expect((await body(res)).code).toBe("WORKSHOP_SLUG_INVALID");
    },
  );

  it("answers 409 WORKSHOP_SLUG_TAKEN for another workshop's slug", async () => {
    await api.call(USER_B, "PUT", "/workshop/profile", { slug: "taken-slug" });
    const res = await api.call(USER_A, "PUT", "/workshop/profile", { slug: "taken-slug" });
    expect(res.status).toBe(409);
    expect((await body(res)).code).toBe("WORKSHOP_SLUG_TAKEN");
  });

  it("locks the slug once the request link has been on, but keeps the same slug accepted", async () => {
    await api.call(USER_A, "PUT", "/workshop/profile", { slug: "mona-atelier", requestLinkEnabled: true });
    await api.call(USER_A, "PUT", "/workshop/profile", { requestLinkEnabled: false });
    const same = await api.call(USER_A, "PUT", "/workshop/profile", {
      slug: "mona-atelier",
      bio: "same slug",
    });
    expect(same.status).toBe(200);
    expect(await body(same)).toMatchObject({ slugLocked: true });
    const changed = await api.call(USER_A, "PUT", "/workshop/profile", { slug: "mona-new" });
    expect(changed.status).toBe(409);
    expect((await body(changed)).code).toBe("WORKSHOP_SLUG_LOCKED");
  });
});

describe("workshop stats API", () => {
  it("counts delivered pieces, on-time percent and clients; null when nothing delivered", async () => {
    expect(await body(await api.call(USER_B, "GET", "/workshop/profile/stats"))).toEqual({
      deliveredPieces: 0,
      onTimePercent: null,
      clientsCount: 0,
    });
    const client = await body(await api.call(USER_B, "POST", "/clients", { name: "ندى" }));
    const makeDelivered = async (dueDate: string) => {
      const order = await body(
        await api.call(USER_B, "POST", "/orders", { clientId: client.id, title: "فستان", dueDate }),
      );
      await api.call(USER_B, "POST", `/orders/${order.id}/stage`, { stage: "delivered" });
    };
    await makeDelivered("2999-01-01");
    await makeDelivered("2020-01-01");
    const stats = await body(await api.call(USER_B, "GET", "/workshop/profile/stats"));
    expect(stats).toEqual({ deliveredPieces: 2, onTimePercent: 50, clientsCount: 1 });
  });
});

describe("public workshop API", () => {
  it("answers 404 while the request link is off or the slug is unknown", async () => {
    await api.call(USER_B, "PUT", "/workshop/profile", { slug: "closed-shop", requestLinkEnabled: false });
    expect((await publicRead("closed-shop", "visitor-1")).status).toBe(404);
    expect((await publicRead("no-such-shop", "visitor-1")).status).toBe(404);
  });

  it("answers 404 for a link name of the wrong shape without asking the database", async () => {
    expect((await publicRead("%00bad", "visitor-5")).status).toBe(404);
    expect((await publicRead("UPPER_case", "visitor-5")).status).toBe(404);
  });

  it("returns only public fields and stats, with no phone, address or client data", async () => {
    await api.call(USER_B, "PUT", "/workshop/profile", {
      slug: "open-shop",
      requestLinkEnabled: true,
      phone: "+201000000099",
      address: "12 Secret Street",
      hourlyRatePiastres: 20000,
      area: "Maadi",
    });
    const res = await publicRead("open-shop", "visitor-2");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const card = await body(res);
    expect(card).toMatchObject({ slug: "open-shop", area: "Maadi", portfolio: [] });
    expect(card.stats).toMatchObject({ clientsCount: 1 });
    const text = JSON.stringify(card);
    for (const secret of ["201000000099", "Secret Street", "hourlyRate", "ندى", "phone", "address"]) {
      expect(text).not.toContain(secret);
    }
  });

  it("limits one address to 30 requests a minute", async () => {
    const results: number[] = [];
    for (let i = 0; i < 31; i += 1) results.push((await publicRead("open-shop", "visitor-3")).status);
    expect(results.slice(0, 30).every((s) => s === 200)).toBe(true);
    expect(results[30]).toBe(429);
    expect((await publicRead("open-shop", "visitor-4")).status).toBe(200);
  });
});
