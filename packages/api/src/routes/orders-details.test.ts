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
  number: number;
  stage: string;
  designId: string | null;
  patternVersionId: string | null;
  measurementSetId: string | null;
  deliveredAt: string | null;
  garmentType: string | null;
  nextAppointment: { at: string; kind: string } | null;
  details: { fields: Record<string, string> };
  version: { id: string };
  items: (Json & {
    kind: string;
    fromStage: string | null;
    toStage: string | null;
    actorId: string | null;
  })[];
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

/** The default client of each user, created once (a user without a plan can only have a few clients). */
const defaultClients = new Map<string, string>();

/**
 * Creates a client for a user; without a name, the user's default client is reused.
 *
 * @param userId - The owner.
 * @param name - Client name; omit to reuse the default client.
 * @returns The client id.
 */
async function newClient(userId: string, name?: string): Promise<string> {
  const known = name ? undefined : defaultClients.get(userId);
  if (known) return known;
  const id = (await body(await api.call(userId, "POST", "/clients", { name: name ?? "منى" }))).id;
  if (!name) defaultClients.set(userId, id);
  return id;
}

/**
 * Creates an order for a user.
 *
 * @param userId - The owner.
 * @param extra - Extra body fields (a `clientId` here replaces the new client).
 * @returns The created order.
 */
async function newOrder(userId: string, extra: Record<string, unknown> = {}): Promise<Json> {
  const clientId = (extra.clientId as string | undefined) ?? (await newClient(userId));
  const res = await api.call(userId, "POST", "/orders", { clientId, title: "فستان", ...extra });
  if (res.status !== 201) throw new Error(JSON.stringify(await res.clone().json()));
  return body(res);
}

/**
 * Creates a design, a measurement set and a saved version for a user.
 *
 * @param userId - Owner.
 * @param clientId - Client the set belongs to, if any.
 * @returns The ids.
 */
async function newPattern(
  userId: string,
  clientId?: string,
): Promise<{ designId: string; versionId: string; setId: string }> {
  const design = await body(await api.call(userId, "POST", "/designs", { category: "dress", title: "t" }));
  const set = await body(
    await api.call(userId, "POST", "/measurements", {
      label: "M",
      sizeLabel: "M",
      measurements: sizeM,
      clientId,
    }),
  );
  const saved = await body(
    await api.call(userId, "POST", `/designs/${design.id}/versions`, {
      spec: seedDress,
      measurementSetId: set.id,
      easeProfile: "regular",
      options: { fabricWidthMm: 1400 },
    }),
  );
  return { designId: design.id, versionId: saved.version.id, setId: set.id };
}

describe("order numbers", () => {
  it("numbers per workshop from 1001 and never reuses a deleted number", async () => {
    const first = await newOrder(USER_A);
    const second = await newOrder(USER_A);
    expect(second.number).toBe(first.number + 1);
    await api.call(USER_A, "DELETE", `/orders/${second.id}`);
    expect((await newOrder(USER_A)).number).toBe(second.number + 1);
  });

  it("starts every workshop at 1001", async () => {
    expect((await newOrder("00000000-0000-4000-8000-0000000000c9")).number).toBe(1001);
  });

  it("ignores a number sent by the client and keeps it on update", async () => {
    const order = await newOrder(USER_B, { number: 5 });
    expect(order.number).toBeGreaterThanOrEqual(1001);
    const patched = await body(
      await api.call(USER_B, "PATCH", `/orders/${order.id}`, { title: "x", number: 7 }),
    );
    expect(patched.number).toBe(order.number);
  });
});

describe("garment and appointment", () => {
  it("stores the garment and appointment, and clears the appointment with null", async () => {
    const appointment = { at: "2026-12-20T09:00:00+02:00", kind: "fitting" };
    const order = await newOrder(USER_A, { garmentType: "فستان سهرة", nextAppointment: appointment });
    expect(order).toMatchObject({ garmentType: "فستان سهرة", nextAppointment: appointment });
    const cleared = await body(
      await api.call(USER_A, "PATCH", `/orders/${order.id}`, { nextAppointment: null }),
    );
    expect(cleared.nextAppointment).toBeNull();
    expect(cleared.garmentType).toBe("فستان سهرة");
  });

  it("refuses an appointment without an offset", async () => {
    const clientId = await newClient(USER_A);
    const res = await api.call(USER_A, "POST", "/orders", {
      clientId,
      title: "x",
      nextAppointment: { at: "2026-12-20T09:00:00", kind: "fitting" },
    });
    expect(res.status).toBe(400);
  });
});

describe("history", () => {
  it("lists created and stage events oldest first with the actor, and derives deliveredAt", async () => {
    const order = await newOrder(USER_A);
    await api.call(USER_A, "POST", `/orders/${order.id}/stage`, { stage: "sewing" });
    await api.call(USER_A, "POST", `/orders/${order.id}/stage`, { stage: "sewing" });
    const delivered = await body(
      await api.call(USER_A, "POST", `/orders/${order.id}/stage`, { stage: "delivered" }),
    );
    expect(delivered.deliveredAt).not.toBeNull();
    const events = await body(await api.call(USER_A, "GET", `/orders/${order.id}/events`));
    expect(events.items.map((e) => [e.kind, e.fromStage, e.toStage])).toEqual([
      ["created", null, "waiting_deposit"],
      ["stage", "waiting_deposit", "sewing"],
      ["stage", "sewing", "delivered"],
    ]);
    expect(events.items.every((e) => e.actorId === USER_A)).toBe(true);
    const back = await body(await api.call(USER_A, "POST", `/orders/${order.id}/stage`, { stage: "ready" }));
    expect(back.deliveredAt).toBeNull();
  });

  it("is 404 for another user's order and 401 without a token", async () => {
    const order = await newOrder(USER_A);
    expect((await api.call(USER_B, "GET", `/orders/${order.id}/events`)).status).toBe(404);
    expect((await api.call(undefined, "GET", `/orders/${order.id}/events`)).status).toBe(401);
  });
});

describe("list search and appointment day", () => {
  it("finds an order by number, #number, Arabic digits, client name and title", async () => {
    const clientId = await newClient(USER_B, "سلمى القاضي");
    const order = await newOrder(USER_B, { clientId, title: "جاكيت كتان" });
    for (const q of [String(order.number), `#${order.number}`, "سلمى", "جاكيت"]) {
      const page = await body(await api.call(USER_B, "GET", `/orders?q=${encodeURIComponent(q)}`));
      expect(page.items.map((o) => o.id)).toContain(order.id);
    }
    const arabic = String(order.number).replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)));
    const arabicQuery = encodeURIComponent(`#${arabic}`);
    const byArabic = await body(await api.call(USER_B, "GET", `/orders?q=${arabicQuery}`));
    expect(byArabic.items.map((o) => o.id)).toContain(order.id);
  });

  it("returns the orders of a Cairo day soonest first", async () => {
    const clientId = await newClient(USER_A, "ليلى");
    const late = await newOrder(USER_A, {
      clientId,
      nextAppointment: { at: "2031-03-04T15:00:00+02:00", kind: "fitting" },
    });
    const early = await newOrder(USER_A, {
      clientId,
      nextAppointment: { at: "2031-03-04T09:00:00+02:00", kind: "measuring" },
    });
    const eveningBefore = await newOrder(USER_A, {
      clientId,
      nextAppointment: { at: "2031-03-03T23:30:00+02:00", kind: "delivery" },
    });
    const page = await body(await api.call(USER_A, "GET", "/orders?appointmentOn=2031-03-04"));
    expect(page.items.map((o) => o.id)).toEqual([early.id, late.id]);
    expect(page.items.map((o) => o.id)).not.toContain(eveningBefore.id);
  });
});

describe("links", () => {
  it("takes the design from the pattern version", async () => {
    const { designId, versionId, setId } = await newPattern(USER_A);
    const order = await newOrder(USER_A, { patternVersionId: versionId, measurementSetId: setId });
    expect(order).toMatchObject({ designId, patternVersionId: versionId, measurementSetId: setId });
  });

  it("refuses a design that is not the version's with 400", async () => {
    const { versionId } = await newPattern(USER_A);
    const other = await newPattern(USER_A);
    const clientId = await newClient(USER_A);
    const res = await api.call(USER_A, "POST", "/orders", {
      clientId,
      title: "x",
      patternVersionId: versionId,
      designId: other.designId,
    });
    expect(res.status).toBe(400);
    expect((await body(res)).details.fields).toHaveProperty("designId");
  });

  it("is 404 for another user's version, design or set, on create and on update", async () => {
    const foreign = await newPattern(USER_B);
    const order = await newOrder(USER_A);
    const clientId = await newClient(USER_A);
    for (const links of [
      { patternVersionId: foreign.versionId },
      { designId: foreign.designId },
      { measurementSetId: foreign.setId },
    ]) {
      expect((await api.call(USER_A, "POST", "/orders", { clientId, title: "x", ...links })).status).toBe(
        404,
      );
      expect((await api.call(USER_A, "PATCH", `/orders/${order.id}`, links)).status).toBe(404);
    }
  });

  it("refuses a measurement set of another client of the caller with 400", async () => {
    const otherClient = await newClient(USER_A, "أخرى");
    const { setId } = await newPattern(USER_A, otherClient);
    const clientId = await newClient(USER_A);
    const res = await api.call(USER_A, "POST", "/orders", { clientId, title: "x", measurementSetId: setId });
    expect(res.status).toBe(400);
    expect((await body(res)).details.fields).toHaveProperty("measurementSetId");
  });

  it("clears the link, not the order, when the design is deleted", async () => {
    const { designId } = await newPattern(USER_A);
    const order = await newOrder(USER_A, { designId });
    expect(order.designId).toBe(designId);
    await api.call(USER_A, "DELETE", `/designs/${designId}`);
    expect((await body(await api.call(USER_A, "GET", `/orders/${order.id}`))).designId).toBeNull();
  });

  it("is 404 for another user's order and 401 without a token on update", async () => {
    const order = await newOrder(USER_A);
    const { designId } = await newPattern(USER_B);
    expect((await api.call(USER_B, "PATCH", `/orders/${order.id}`, { designId })).status).toBe(404);
    expect((await api.call(undefined, "PATCH", `/orders/${order.id}`, { garmentType: "x" })).status).toBe(
      401,
    );
  });
});

describe("order messages API", () => {
  it("records the kind only and lists it in the history", async () => {
    const order = await newOrder(USER_A);
    const res = await api.call(USER_A, "POST", `/orders/${order.id}/messages`, { kind: "paymentReminder" });
    expect(res.status).toBe(201);
    const event = (await res.json()) as { kind: string; data: Record<string, unknown> };
    expect(event.kind).toBe("message");
    expect(event.data).toEqual({ template: "paymentReminder" });
    const history = (await (await api.call(USER_A, "GET", `/orders/${order.id}/events`)).json()) as {
      items: { kind: string }[];
    };
    expect(history.items.map((e) => e.kind)).toContain("message");
  });

  it("refuses an unknown kind, another user's order and a missing token", async () => {
    const order = await newOrder(USER_A);
    expect((await api.call(USER_A, "POST", `/orders/${order.id}/messages`, { kind: "x" })).status).toBe(400);
    expect(
      (await api.call(USER_B, "POST", `/orders/${order.id}/messages`, { kind: "stageUpdate" })).status,
    ).toBe(404);
    expect(
      (await api.call(undefined, "POST", `/orders/${order.id}/messages`, { kind: "stageUpdate" })).status,
    ).toBe(401);
  });
});
