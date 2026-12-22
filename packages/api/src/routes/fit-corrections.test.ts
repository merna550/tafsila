import { seedDress, sizeM } from "@tafsila/test-fixtures";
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
  clientId: string | null;
  designId: string | null;
  patternVersionId: string | null;
  measurementSetId: string | null;
  corrections: {
    id: string;
    position: number;
    measurementKey: string;
    deltaMm: number;
    appliedVersionNo: number | null;
  }[];
  pattern: { versionNo: number; measurementsMm: Record<string, number> } | null;
  preview: { nextVersionNo: number; changedPieces: { id: string }[]; status: string } | null;
  measurementSet: {
    id: string;
    clientId: string | null;
    label: string;
    measurements: Record<string, number>;
  };
  version: { id: string; versionNo: number; measurementSetId: string; measurements: Record<string, number> };
  changedPieces: { id: string }[];
  hints: { measurementKey: string; direction: string; suggestedMm: number | null }[];
  items: { id: string }[];
  total: number;
}

/**
 * Reads a JSON body.
 *
 * @param res - A response.
 * @returns The parsed body.
 */
async function body(res: Response): Promise<Json> {
  return (await res.json()) as Json;
}

/**
 * Creates a client and an order for user A, optionally linked to a saved pattern (design, set and version).
 *
 * @param withPattern - Whether to link a pattern.
 * @param clientId - Reuse this client.
 * @returns The order, its client and the pattern ids.
 */
async function newOrder(withPattern: boolean, clientId?: string) {
  const client = clientId ?? (await body(await api.call(USER_A, "POST", "/clients", { name: "Nora" }))).id;
  let links = {};
  let versionId = "";
  if (withPattern) {
    const design = await body(await api.call(USER_A, "POST", "/designs", { category: "dress", title: "t" }));
    const set = await body(
      await api.call(USER_A, "POST", "/measurements", {
        clientId: client,
        label: "M",
        sizeLabel: "M",
        measurements: sizeM,
      }),
    );
    const saved = await body(
      await api.call(USER_A, "POST", `/designs/${design.id}/versions`, {
        spec: seedDress,
        measurementSetId: set.id,
        easeProfile: "regular",
        options: { fabricWidthMm: 1400 },
      }),
    );
    versionId = saved.version.id;
    links = { designId: design.id, patternVersionId: versionId, measurementSetId: set.id };
  }
  const order = await body(
    await api.call(USER_A, "POST", "/orders", { clientId: client, title: "فستان", ...links }),
  );
  return { orderId: order.id, clientId: client, designId: order.designId, versionId };
}

/**
 * Counts the user's measurement sets.
 *
 * @returns The total.
 */
async function setCount(): Promise<number> {
  return (await body(await api.call(USER_A, "GET", "/measurements?limit=100"))).total;
}

const WAIST_DOWN = { corrections: [{ measurementKey: "waist", deltaMm: -20, note: "tight" }] };

describe("fit corrections API", () => {
  it("answers 401 without a token", async () => {
    const { orderId } = await newOrder(false);
    for (const [method, path] of [
      ["GET", `/orders/${orderId}/fit-corrections`],
      ["PUT", `/orders/${orderId}/fit-corrections`],
      ["POST", `/orders/${orderId}/fit-corrections/apply`],
      ["GET", `/clients/${orderId}/correction-hints`],
    ] as const) {
      expect((await api.call(undefined, method, path, method === "GET" ? undefined : {})).status).toBe(401);
    }
  });

  it("notes corrections on an order with no pattern and refuses to apply them (FIT_NO_PATTERN)", async () => {
    const { orderId } = await newOrder(false);
    const put = await api.call(USER_A, "PUT", `/orders/${orderId}/fit-corrections`, WAIST_DOWN);
    expect(put.status).toBe(200);
    const saved = await body(put);
    expect(saved).toMatchObject({ pattern: null, preview: null });
    expect(saved.corrections).toMatchObject([
      { position: 1, measurementKey: "waist", deltaMm: -20, appliedVersionNo: null },
    ]);
    const before = await setCount();
    const apply = await api.call(USER_A, "POST", `/orders/${orderId}/fit-corrections/apply`, {
      updateClient: false,
    });
    expect(apply.status).toBe(409);
    expect((await body(apply)).code).toBe("FIT_NO_PATTERN");
    expect(await setCount()).toBe(before);
    expect(
      (await body(await api.call(USER_A, "GET", `/orders/${orderId}/fit-corrections`))).corrections,
    ).toHaveLength(1);
  });

  it("refuses a bad body: zero, over 20 cm, an unknown key and a repeated key", async () => {
    const { orderId } = await newOrder(false);
    for (const corrections of [
      [{ measurementKey: "waist", deltaMm: 0 }],
      [{ measurementKey: "waist", deltaMm: 201 }],
      [{ measurementKey: "tail", deltaMm: 5 }],
      [
        { measurementKey: "waist", deltaMm: 5 },
        { measurementKey: "waist", deltaMm: 10 },
      ],
    ]) {
      expect(
        (await api.call(USER_A, "PUT", `/orders/${orderId}/fit-corrections`, { corrections })).status,
      ).toBe(400);
    }
  });

  it("applies a fitting to an approved order (it moves the version itself) while PATCH of the version stays refused", async () => {
    const { orderId, versionId } = await newOrder(true);
    const link = (await (await api.call(USER_A, "POST", `/orders/${orderId}/approval`)).json()) as {
      url: string;
    };
    await api.app.request(`/api/public/approvals/${link.url.split("/a/")[1]}/approve`, {
      method: "POST",
      headers: { "x-real-ip": "fit-approved" },
    });
    await api.call(USER_A, "PUT", `/orders/${orderId}/fit-corrections`, WAIST_DOWN);
    const patch = await api.call(USER_A, "PATCH", `/orders/${orderId}`, {
      patternVersionId: "00000000-0000-4000-8000-0000000000e9",
    });
    expect(patch.status).toBe(422);
    const res = await api.call(USER_A, "POST", `/orders/${orderId}/fit-corrections/apply`, {
      updateClient: false,
    });
    expect(res.status).toBe(201);
    const order = await body(await api.call(USER_A, "GET", `/orders/${orderId}`));
    expect(order.patternVersionId).not.toBe(versionId);
  });

  it("previews, then applies: one set and one version equal to the old measurements plus the deltas", async () => {
    const { orderId, clientId, versionId } = await newOrder(true);
    await api.call(USER_A, "PUT", `/orders/${orderId}/fit-corrections`, {
      corrections: [
        { measurementKey: "waist", deltaMm: -20 },
        { measurementKey: "armLength", deltaMm: 15, note: "short at the wrist" },
      ],
    });
    const listed = await body(await api.call(USER_A, "GET", `/orders/${orderId}/fit-corrections`));
    expect(listed.pattern).toMatchObject({ versionNo: 1 });
    expect(listed.pattern?.measurementsMm.waist).toBe(sizeM.waist);
    expect(listed.preview).toMatchObject({ nextVersionNo: 2 });
    expect(listed.preview?.changedPieces.length).toBeGreaterThan(0);
    const sets = await setCount();
    const res = await api.call(USER_A, "POST", `/orders/${orderId}/fit-corrections/apply`, {
      updateClient: true,
    });
    expect(res.status).toBe(201);
    const applied = await body(res);
    expect(applied.version.versionNo).toBe(2);
    expect(applied.version.id).not.toBe(versionId);
    expect(applied.version.measurements).toMatchObject({
      waist: sizeM.waist - 20,
      armLength: sizeM.armLength + 15,
      bust: sizeM.bust,
    });
    expect(applied.measurementSet.measurements).toEqual(applied.version.measurements);
    expect(applied.measurementSet).toMatchObject({ clientId });
    expect(applied.measurementSet.label).toMatch(/^fitting \d{4}-\d{2}-\d{2}$/);
    expect(applied.version.measurementSetId).toBe(applied.measurementSet.id);
    expect(applied.changedPieces.length).toBeGreaterThan(0);
    expect(await setCount()).toBe(sets + 1);
    const order = await body(await api.call(USER_A, "GET", `/orders/${orderId}`));
    expect(order).toMatchObject({
      patternVersionId: applied.version.id,
      measurementSetId: applied.measurementSet.id,
    });
    const after = await body(await api.call(USER_A, "GET", `/orders/${orderId}/fit-corrections`));
    expect(after.corrections.map((c) => c.appliedVersionNo)).toEqual([2, 2]);
    expect(after.preview).toBeNull();
    const again = await api.call(USER_A, "POST", `/orders/${orderId}/fit-corrections/apply`, {
      updateClient: true,
    });
    expect((await body(again)).code).toBe("FIT_NOTHING_TO_APPLY");
  });

  it("keeps the set with the order only when updateClient is false", async () => {
    const { orderId } = await newOrder(true);
    await api.call(USER_A, "PUT", `/orders/${orderId}/fit-corrections`, WAIST_DOWN);
    const applied = await body(
      await api.call(USER_A, "POST", `/orders/${orderId}/fit-corrections/apply`, { updateClient: false }),
    );
    expect(applied.measurementSet.clientId).toBeNull();
  });

  it("saves nothing when the engine refuses the pattern (PATTERN_INVALID) or the measurements are implausible", async () => {
    const { orderId, designId } = await newOrder(true);
    const sets = await setCount();
    for (const [corrections, code, status] of [
      [[{ measurementKey: "upperArm", deltaMm: 200 }], "PATTERN_INVALID", 422],
      [[{ measurementKey: "neck", deltaMm: 200 }], "MEASUREMENTS_INVALID", 422],
      [[{ measurementKey: "wrist", deltaMm: -200 }], "VALIDATION_FAILED", 400],
    ] as const) {
      await api.call(USER_A, "PUT", `/orders/${orderId}/fit-corrections`, { corrections });
      const listed = await body(await api.call(USER_A, "GET", `/orders/${orderId}/fit-corrections`));
      expect(listed.preview?.status).toBe("invalid");
      const res = await api.call(USER_A, "POST", `/orders/${orderId}/fit-corrections/apply`, {
        updateClient: true,
      });
      expect(res.status).toBe(status);
      expect((await body(res)).code).toBe(code);
    }
    expect(await setCount()).toBe(sets);
    const versions = await body(await api.call(USER_A, "GET", `/designs/${designId}/versions`));
    expect(versions.total).toBe(1);
    const corrections = (await body(await api.call(USER_A, "GET", `/orders/${orderId}/fit-corrections`)))
      .corrections;
    expect(corrections.every((c) => c.appliedVersionNo === null)).toBe(true);
  });

  it("hides another workshop's order and client (404)", async () => {
    const { orderId, clientId } = await newOrder(true);
    expect((await api.call(USER_B, "GET", `/orders/${orderId}/fit-corrections`)).status).toBe(404);
    expect((await api.call(USER_B, "PUT", `/orders/${orderId}/fit-corrections`, WAIST_DOWN)).status).toBe(
      404,
    );
    expect(
      (await api.call(USER_B, "POST", `/orders/${orderId}/fit-corrections/apply`, { updateClient: true }))
        .status,
    ).toBe(404);
    expect((await api.call(USER_B, "GET", `/clients/${clientId}/correction-hints`)).status).toBe(404);
  });
});

describe("correction hints API", () => {
  /**
   * Notes a waist correction on a fresh order of the client.
   *
   * @param clientId - The client.
   * @param deltaMm - The correction.
   */
  async function correctOrder(clientId: string, deltaMm: number): Promise<void> {
    const { orderId } = await newOrder(false, clientId);
    await api.call(USER_A, "PUT", `/orders/${orderId}/fit-corrections`, {
      corrections: [{ measurementKey: "waist", deltaMm }],
    });
  }

  it("appears only after three orders corrected the same measurement the same way, and can be accepted", async () => {
    const client = await body(await api.call(USER_A, "POST", "/clients", { name: "Hind" }));
    await api.call(USER_A, "POST", "/measurements", { clientId: client.id, label: "M", measurements: sizeM });
    await correctOrder(client.id, -20);
    await correctOrder(client.id, -15);
    expect(
      (await body(await api.call(USER_A, "GET", `/clients/${client.id}/correction-hints`))).hints,
    ).toEqual([]);
    await correctOrder(client.id, -20);
    const { hints } = await body(await api.call(USER_A, "GET", `/clients/${client.id}/correction-hints`));
    expect(hints).toMatchObject([
      { measurementKey: "waist", direction: "smaller", suggestedMm: sizeM.waist - 20 },
    ]);
    const accepted = await api.call(
      USER_A,
      "POST",
      `/clients/${client.id}/correction-hints/waist/accept`,
      {},
    );
    expect(accepted.status).toBe(201);
    const set = (await accepted.json()) as { id: string; measurements: { waist: number } };
    expect(set.measurements.waist).toBe(sizeM.waist - 20);
    const newest = (await (
      await api.call(USER_A, "GET", `/measurements?clientId=${client.id}&limit=1`)
    ).json()) as {
      items: { id: string }[];
    };
    expect(newest.items[0]?.id).toBe(set.id);
  });

  it("does not appear when the third order went the other way", async () => {
    const client = await body(await api.call(USER_A, "POST", "/clients", { name: "Salma" }));
    await correctOrder(client.id, -20);
    await correctOrder(client.id, -20);
    await correctOrder(client.id, 10);
    expect(
      (await body(await api.call(USER_A, "GET", `/clients/${client.id}/correction-hints`))).hints,
    ).toEqual([]);
    expect(
      (await api.call(USER_A, "POST", `/clients/${client.id}/correction-hints/waist/accept`, {})).status,
    ).toBe(404);
  });
});
