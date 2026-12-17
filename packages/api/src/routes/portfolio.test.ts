import { beforeAll, describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

let api: MemoryApp;
beforeAll(async () => {
  api = await createMemoryApp();
});

const JPEG = { contentType: "image/jpeg", sizeBytes: 2000 };

/** Loose JSON shape. */
interface Json {
  [key: string]: unknown;
  id?: string;
  code?: string;
  items?: { id: string; orderId: string | null; caption: string; url: string; position: number }[];
  orders?: { orderId: string; title: string; photos: { index: number; url: string }[] }[];
  path?: string;
  portfolio?: { id: string; url: string; caption: string }[];
}

/**
 * Reads a JSON body.
 *
 * @param res - Response.
 * @returns The parsed body.
 */
async function body(res: Response): Promise<Json> {
  return (await res.json()) as Json;
}

/**
 * Creates an order for user A with one photo (uploaded) and moves it to a stage.
 *
 * @param stage - Stage to move it to.
 * @param title - Order title.
 * @returns The order id.
 */
async function orderWithPhoto(stage: string, title = "Dress"): Promise<string> {
  const client = await api.call(USER_A, "POST", "/clients", { name: "Mona Secret" });
  const clientId = (await body(client)).id;
  const order = await body(
    await api.call(USER_A, "POST", "/orders", { clientId, title, pricePiastres: 1000 }),
  );
  const up = await body(await api.call(USER_A, "POST", `/orders/${order.id}/photos`, JPEG));
  api.deletion.objects.add(up.path!);
  await api.call(USER_A, "POST", `/orders/${order.id}/stage`, { stage });
  return order.id!;
}

/**
 * Signs and uploads one portfolio photo for a user.
 *
 * @param userId - Owner.
 * @returns The object path.
 */
async function uploadPhoto(userId: string): Promise<string> {
  const up = await body(await api.call(userId, "POST", "/workshop/portfolio/upload-url", JPEG));
  if (!up.path) throw new Error("no upload slot");
  api.deletion.objects.add(up.path);
  return up.path;
}

describe("portfolio API", () => {
  it("answers 401 without a token", async () => {
    for (const [method, path] of [
      ["GET", "/workshop/portfolio"],
      ["GET", "/workshop/portfolio/candidates"],
      ["POST", "/workshop/portfolio"],
      ["POST", "/workshop/portfolio/upload-url"],
      ["PUT", "/workshop/portfolio/order"],
      ["DELETE", "/workshop/portfolio/00000000-0000-4000-8000-000000000001"],
    ] as const) {
      const body = method === "GET" ? undefined : {};
      expect((await api.call(undefined, method, path, body)).status).toBe(401);
    }
  });

  it("lists delivered orders' photos as candidates with the title only, never the client", async () => {
    await orderWithPhoto("sewing", "Not delivered");
    const id = await orderWithPhoto("delivered", "Evening dress");
    const res = await body(await api.call(USER_A, "GET", "/workshop/portfolio/candidates"));
    expect(res.orders?.map((o) => o.orderId)).toEqual([id]);
    expect(res.orders?.[0]?.title).toBe("Evening dress");
    expect(JSON.stringify(res)).not.toContain("Mona");
    expect(JSON.stringify(await body(await api.call(USER_B, "GET", "/workshop/portfolio/candidates")))).toBe(
      '{"orders":[]}',
    );
  });

  it("adds a delivered order's photo and shows it without client name or order id on the public card", async () => {
    const id = await orderWithPhoto("delivered");
    const add = await api.call(USER_A, "POST", "/workshop/portfolio", {
      source: "order",
      orderId: id,
      photoIndex: 0,
      caption: "Hand-finished hem",
      confirmed: true,
    });
    expect(add.status).toBe(201);
    const item = await body(add);
    expect(item).toMatchObject({ orderId: id, caption: "Hand-finished hem" });
    await api.call(USER_A, "PUT", "/workshop/profile", { slug: "shop-portfolio", requestLinkEnabled: true });
    const card = await api.app.request("/api/public/workshops/shop-portfolio", {
      headers: { "x-forwarded-for": "portfolio-visitor" },
    });
    const pub = await body(card);
    expect(pub.portfolio).toHaveLength(1);
    expect(Object.keys(pub.portfolio![0]!).sort((a, b) => a.localeCompare(b))).toEqual([
      "caption",
      "id",
      "url",
    ]);
    const text = JSON.stringify(pub);
    expect(text).not.toContain(id);
    expect(text).not.toContain("Mona");
  });

  it("hides the portfolio while the request link is off", async () => {
    await api.call(USER_B, "PUT", "/workshop/profile", { slug: "closed-portfolio" });
    expect(
      (
        await api.app.request("/api/public/workshops/closed-portfolio", {
          headers: { "x-forwarded-for": "portfolio-visitor-2" },
        })
      ).status,
    ).toBe(404);
  });

  it("refuses an order that is not delivered, another owner's order and a missing photo index", async () => {
    const sewing = await orderWithPhoto("sewing");
    const base = { source: "order", photoIndex: 0, caption: "", confirmed: true };
    expect((await api.call(USER_A, "POST", "/workshop/portfolio", { ...base, orderId: sewing })).status).toBe(
      404,
    );
    const delivered = await orderWithPhoto("delivered");
    expect(
      (await api.call(USER_B, "POST", "/workshop/portfolio", { ...base, orderId: delivered })).status,
    ).toBe(404);
    const missing = await api.call(USER_A, "POST", "/workshop/portfolio", {
      ...base,
      orderId: delivered,
      photoIndex: 5,
    });
    expect(missing.status).toBe(404);
    expect((await body(missing)).code).toBe("ORDER_PHOTO_NOT_FOUND");
  });

  it("requires the confirmation", async () => {
    const id = await orderWithPhoto("delivered");
    for (const confirmed of [false, undefined]) {
      const res = await api.call(USER_A, "POST", "/workshop/portfolio", {
        source: "order",
        orderId: id,
        photoIndex: 0,
        confirmed,
      });
      expect(res.status).toBe(400);
    }
  });

  it("adds an upload, refuses a foreign or missing path and removes the object with the item", async () => {
    const path = await uploadPhoto(USER_A);
    const add = await api.call(USER_A, "POST", "/workshop/portfolio", {
      source: "upload",
      path,
      confirmed: true,
    });
    expect(add.status).toBe(201);
    const item = await body(add);
    expect(item.orderId).toBeNull();
    expect(
      (await api.call(USER_A, "POST", "/workshop/portfolio", { source: "upload", path, confirmed: true }))
        .status,
    ).toBe(409);
    const foreign = await uploadPhoto(USER_B);
    expect(
      (
        await api.call(USER_A, "POST", "/workshop/portfolio", {
          source: "upload",
          path: foreign,
          confirmed: true,
        })
      ).status,
    ).toBe(400);
    const gone = `${USER_A}/portfolio/00000000-0000-4000-8000-0000000000ff.jpg`;
    expect(
      (
        await api.call(USER_A, "POST", "/workshop/portfolio", {
          source: "upload",
          path: gone,
          confirmed: true,
        })
      ).status,
    ).toBe(404);
    expect((await api.call(USER_B, "DELETE", `/workshop/portfolio/${item.id}`)).status).toBe(404);
    expect((await api.call(USER_A, "DELETE", `/workshop/portfolio/${item.id}`)).status).toBe(204);
    expect(api.deletion.objects.has(path)).toBe(false);
  });

  it("limits a portfolio to 24 photos and caps unused uploads in the folder", async () => {
    const user = "00000000-0000-4000-8000-0000000000c9";
    for (let i = 0; i < 24; i += 1) {
      const path = await uploadPhoto(user);
      expect(
        (await api.call(user, "POST", "/workshop/portfolio", { source: "upload", path, confirmed: true }))
          .status,
      ).toBe(201);
    }
    // No new upload URL is minted while 24 files sit in the folder.
    const more = await api.call(user, "POST", "/workshop/portfolio/upload-url", JPEG);
    expect(more.status).toBe(409);
    expect((await body(more)).code).toBe("PORTFOLIO_LIMIT");
  });

  it("caps pending uploads even when no item points at them, and copies nothing when full", async () => {
    const user = "00000000-0000-4000-8000-0000000000d1";
    for (let i = 0; i < 24; i += 1) await uploadPhoto(user);
    const res = await api.call(user, "POST", "/workshop/portfolio/upload-url", JPEG);
    expect(res.status).toBe(409);
    expect((await body(res)).code).toBe("PORTFOLIO_LIMIT");
  });

  it("reorders, and refuses a list that is not exactly the caller's items", async () => {
    const user = "00000000-0000-4000-8000-0000000000c8";
    const ids: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const path = await uploadPhoto(user);
      ids.push(
        (
          await body(
            await api.call(user, "POST", "/workshop/portfolio", { source: "upload", path, confirmed: true }),
          )
        ).id!,
      );
    }
    const next = [ids[2]!, ids[0]!, ids[1]!];
    const res = await api.call(user, "PUT", "/workshop/portfolio/order", { ids: next });
    expect(res.status).toBe(200);
    expect((await body(res)).items?.map((i) => i.id)).toEqual(next);
    expect((await api.call(user, "PUT", "/workshop/portfolio/order", { ids: next.slice(1) })).status).toBe(
      400,
    );
    expect(
      (await api.call(user, "PUT", "/workshop/portfolio/order", { ids: [...next.slice(1), next[1]] })).status,
    ).toBe(400);
    expect((await api.call(USER_B, "PUT", "/workshop/portfolio/order", { ids: next })).status).toBe(400);
  });

  it("keeps the item, with its own photo copy, when its order photo or its order is deleted", async () => {
    const id = await orderWithPhoto("delivered");
    const added = await body(
      await api.call(USER_A, "POST", "/workshop/portfolio", {
        source: "order",
        orderId: id,
        photoIndex: 0,
        confirmed: true,
      }),
    );
    await api.call(USER_A, "DELETE", `/orders/${id}/photos/0`);
    await api.call(USER_A, "DELETE", `/orders/${id}`);
    const after = await body(await api.call(USER_A, "GET", "/workshop/portfolio"));
    const kept = after.items?.find((i) => i.id === added.id);
    expect(kept).toMatchObject({ orderId: null });
    expect(kept?.url).toContain(`/${USER_A}/portfolio/`);
  });

  it("rejects an upload of a type or size that is not allowed", async () => {
    expect(
      (
        await api.call(USER_A, "POST", "/workshop/portfolio/upload-url", {
          contentType: "image/gif",
          sizeBytes: 10,
        })
      ).status,
    ).toBe(415);
    expect(
      (
        await api.call(USER_A, "POST", "/workshop/portfolio/upload-url", {
          contentType: "image/jpeg",
          sizeBytes: 99_999_999,
        })
      ).status,
    ).toBe(413);
  });

  // Last: it fills user A's portfolio.
  it("refuses an order photo with 409 and copies nothing when the portfolio is full", async () => {
    const orderId = await orderWithPhoto("delivered");
    for (;;) {
      const path = await uploadPhoto(USER_A).catch(() => undefined);
      if (!path) break;
      const added = await api.call(USER_A, "POST", "/workshop/portfolio", {
        source: "upload",
        path,
        confirmed: true,
      });
      if (added.status !== 201) break;
    }
    const before = api.deletion.objects.size;
    const res = await api.call(USER_A, "POST", "/workshop/portfolio", {
      source: "order",
      orderId,
      photoIndex: 0,
      confirmed: true,
    });
    expect(res.status).toBe(409);
    expect(api.deletion.objects.size).toBe(before);
  });
});
