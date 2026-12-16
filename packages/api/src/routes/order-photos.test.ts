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
  const res = await api.call(USER_A, "POST", "/orders", { clientId, title: "Dress", pricePiastres: 1000 });
  return ((await res.json()) as { id: string }).id;
}

const JPEG = { contentType: "image/jpeg", sizeBytes: 2000 };

/** One photo as the list returns it. */
type Listed = { photos: { index: number; path: string }[] };

describe("order photos API", () => {
  it("answers 401 without a token", async () => {
    const id = await createOrderAsA();
    for (const [method, path] of [
      ["POST", `/orders/${id}/photos`],
      ["GET", `/orders/${id}/photos`],
      ["DELETE", `/orders/${id}/photos/0`],
    ] as const) {
      expect((await api.call(undefined, method, path, method === "POST" ? JPEG : undefined)).status).toBe(
        401,
      );
    }
  });

  it("signs an upload (201), lists it after the upload and deletes it (204)", async () => {
    const id = await createOrderAsA();
    const up = await api.call(USER_A, "POST", `/orders/${id}/photos`, JPEG);
    expect(up.status).toBe(201);
    const upload = (await up.json()) as { index: number; path: string; signedUrl: string };
    expect(upload).toMatchObject({ index: 0, path: `${USER_A}/${id}/1.jpg` });
    api.deletion.objects.add(upload.path);
    const list = await api.call(USER_A, "GET", `/orders/${id}/photos`);
    const body = (await list.json()) as Listed & { photos: { url: string }[] };
    expect(body.photos.map((p) => p.index)).toEqual([0]);
    expect(body.photos[0]?.url).toContain("expires=300");
    expect((await api.call(USER_A, "DELETE", `/orders/${id}/photos/0`)).status).toBe(204);
    expect(api.deletion.objects.has(upload.path)).toBe(false);
    expect(((await (await api.call(USER_A, "GET", `/orders/${id}/photos`)).json()) as Listed).photos).toEqual(
      [],
    );
  });

  it("never reuses a file name after a delete and shifts the positions", async () => {
    const id = await createOrderAsA();
    const paths: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const up = await api.call(USER_A, "POST", `/orders/${id}/photos`, JPEG);
      paths.push(((await up.json()) as { path: string }).path);
    }
    await api.call(USER_A, "DELETE", `/orders/${id}/photos/0`);
    const next = await api.call(USER_A, "POST", `/orders/${id}/photos`, {
      ...JPEG,
      contentType: "image/png",
    });
    expect(await next.json()).toMatchObject({ index: 2, path: `${USER_A}/${id}/4.png` });
    expect(paths).toEqual([`${USER_A}/${id}/1.jpg`, `${USER_A}/${id}/2.jpg`, `${USER_A}/${id}/3.jpg`]);
  });

  it.each([
    [{ ...JPEG, sizeBytes: 11 * 1024 * 1024 }, 413, "PHOTO_TOO_LARGE"],
    [{ ...JPEG, contentType: "image/gif" }, 415, "PHOTO_TYPE_NOT_ALLOWED"],
  ])("refuses %j with %i %s", async (body, status, code) => {
    const id = await createOrderAsA();
    const res = await api.call(USER_A, "POST", `/orders/${id}/photos`, body);
    expect(res.status).toBe(status);
    expect(((await res.json()) as { code: string }).code).toBe(code);
  });

  it("refuses a seventh photo with 409 ORDER_PHOTO_LIMIT", async () => {
    const id = await createOrderAsA();
    for (let i = 0; i < 6; i += 1) {
      expect((await api.call(USER_A, "POST", `/orders/${id}/photos`, JPEG)).status).toBe(201);
    }
    const res = await api.call(USER_A, "POST", `/orders/${id}/photos`, JPEG);
    expect(res.status).toBe(409);
    expect(((await res.json()) as { code: string }).code).toBe("ORDER_PHOTO_LIMIT");
  });

  it("answers 404 ORDER_PHOTO_NOT_FOUND for an empty position and 404 for another user's order", async () => {
    const id = await createOrderAsA();
    const empty = await api.call(USER_A, "DELETE", `/orders/${id}/photos/3`);
    expect(empty.status).toBe(404);
    expect(((await empty.json()) as { code: string }).code).toBe("ORDER_PHOTO_NOT_FOUND");
    expect((await api.call(USER_B, "POST", `/orders/${id}/photos`, JPEG)).status).toBe(404);
    expect((await api.call(USER_B, "GET", `/orders/${id}/photos`)).status).toBe(404);
    expect((await api.call(USER_B, "DELETE", `/orders/${id}/photos/0`)).status).toBe(404);
    expect((await api.call(USER_A, "DELETE", `/orders/${id}/photos/9`)).status).toBe(400);
  });

  it("removes the files when the order is deleted, and keeps another user's files", async () => {
    const id = await createOrderAsA();
    const up = await api.call(USER_A, "POST", `/orders/${id}/photos`, JPEG);
    const { path } = (await up.json()) as { path: string };
    api.deletion.objects.add(path);
    const other = `${USER_B}/00000000-0000-4000-8000-0000000000ff/1.jpg`;
    api.deletion.objects.add(other);
    expect((await api.call(USER_A, "DELETE", `/orders/${id}`)).status).toBe(204);
    expect(api.deletion.objects.has(path)).toBe(false);
    expect(api.deletion.objects.has(other)).toBe(true);
  });
});
