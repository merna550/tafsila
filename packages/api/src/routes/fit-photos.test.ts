import { beforeAll, describe, expect, it } from "vitest";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

let api: MemoryApp;
beforeAll(async () => {
  api = await createMemoryApp();
});

/**
 * Creates a client and an order as user A.
 *
 * @returns The order id.
 */
async function createOrderAsA(): Promise<string> {
  const client = await api.call(USER_A, "POST", "/clients", { name: "Mona" });
  const clientId = ((await client.json()) as { id: string }).id;
  const res = await api.call(USER_A, "POST", "/orders", { clientId, title: "Dress" });
  return ((await res.json()) as { id: string }).id;
}

const JPEG = { contentType: "image/jpeg", sizeBytes: 2000 };

/** One listed photo. */
type Listed = { photos: { slot: string; path: string; url: string }[] };

describe("fitting photos API", () => {
  it("answers 401 without a token", async () => {
    const id = await createOrderAsA();
    expect((await api.call(undefined, "GET", `/orders/${id}/fit-photos`)).status).toBe(401);
    expect(
      (await api.call(undefined, "POST", `/orders/${id}/fit-photos`, { ...JPEG, slot: "front" })).status,
    ).toBe(401);
    expect((await api.call(undefined, "DELETE", `/orders/${id}/fit-photos/front`)).status).toBe(401);
  });

  it("signs an upload under the fit folder, lists it and deletes it", async () => {
    const id = await createOrderAsA();
    const up = await api.call(USER_A, "POST", `/orders/${id}/fit-photos`, { ...JPEG, slot: "front" });
    expect(up.status).toBe(201);
    const upload = (await up.json()) as { slot: string; path: string };
    expect(upload).toMatchObject({ slot: "front", path: `${USER_A}/${id}/fit/front.jpg` });
    api.deletion.objects.add(upload.path);
    const list = (await (await api.call(USER_A, "GET", `/orders/${id}/fit-photos`)).json()) as Listed;
    expect(list.photos.map((p) => p.slot)).toEqual(["front"]);
    expect(list.photos[0]?.url).toContain("expires=300");
    expect((await api.call(USER_A, "DELETE", `/orders/${id}/fit-photos/front`)).status).toBe(204);
    expect(api.deletion.objects.has(upload.path)).toBe(false);
    const gone = await api.call(USER_A, "DELETE", `/orders/${id}/fit-photos/front`);
    expect(gone.status).toBe(404);
    expect(((await gone.json()) as { code: string }).code).toBe("FIT_PHOTO_NOT_FOUND");
  });

  it("replaces the photo of a slot and removes the old file when the type changes", async () => {
    const id = await createOrderAsA();
    const first = (await (
      await api.call(USER_A, "POST", `/orders/${id}/fit-photos`, { ...JPEG, slot: "back" })
    ).json()) as { path: string };
    api.deletion.objects.add(first.path);
    const second = (await (
      await api.call(USER_A, "POST", `/orders/${id}/fit-photos`, {
        contentType: "image/png",
        sizeBytes: 100,
        slot: "back",
      })
    ).json()) as { path: string };
    api.deletion.objects.add(second.path);
    expect(second.path).toBe(`${USER_A}/${id}/fit/back.png`);
    expect(api.deletion.objects.has(first.path)).toBe(false);
  });

  it("refuses a wrong type, a big file and a bad slot", async () => {
    const id = await createOrderAsA();
    const wrong = await api.call(USER_A, "POST", `/orders/${id}/fit-photos`, {
      contentType: "image/gif",
      sizeBytes: 10,
      slot: "front",
    });
    expect(wrong.status).toBe(415);
    const big = await api.call(USER_A, "POST", `/orders/${id}/fit-photos`, {
      ...JPEG,
      sizeBytes: 99_000_000,
      slot: "front",
    });
    expect(big.status).toBe(413);
    expect(
      (await api.call(USER_A, "POST", `/orders/${id}/fit-photos`, { ...JPEG, slot: "side" })).status,
    ).toBe(400);
  });

  it("hides another workshop's order (404)", async () => {
    const id = await createOrderAsA();
    expect((await api.call(USER_B, "GET", `/orders/${id}/fit-photos`)).status).toBe(404);
    expect(
      (await api.call(USER_B, "POST", `/orders/${id}/fit-photos`, { ...JPEG, slot: "front" })).status,
    ).toBe(404);
    expect((await api.call(USER_B, "DELETE", `/orders/${id}/fit-photos/front`)).status).toBe(404);
  });
});
