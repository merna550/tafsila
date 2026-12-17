import { sizeM } from "@tafsila/test-fixtures";
import { beforeAll, describe, expect, it } from "vitest";
import { createMemoryStore } from "../adapters/memory/memory-store";
import { createMemoryReportRepository } from "../adapters/memory/report-repository";
import { createMemoryApp, USER_A, USER_B, type MemoryApp } from "../test-support/memory-app";

/** The fixed "now": 16 December 2026, 10:00 in Cairo. Payments below are paid in November 2025, away from any order's creation day. */
let now = new Date("2026-12-16T08:00:00Z");
let api: MemoryApp;
const ids = { mona: "", other: "", o1: "", o2: "", statement: "", income: "", bReport: "" };
const PERIOD = { from: "2025-11-01", to: "2025-11-30" };

/** Loose shape of the JSON bodies these tests read. */
interface Json {
  id: string;
  code: string;
  number: string;
  sentVia: string | null;
  total: number;
  items: { id: string; number: string; kind: string; client: { name: string } | null }[];
  report: {
    kind: string;
    header: { name: string };
    orders: { id: string; paidPiastres: number; remainingPiastres: number }[] | null;
    payments: { amountPiastres: number; note: string | null }[] | null;
    totals: Record<string, number> | null;
    set: { label: string } | null;
    client: { name: string; notes: string | null };
    byMethod: { method: string; percent: number }[] | null;
    byMonth: { month: string; amountPiastres: number }[] | null;
  };
}

/**
 * Makes a caller for one app: it calls the API as a user and reads the JSON body.
 *
 * @param app - The app to call.
 * @returns A function taking the caller, method, path and optional body.
 */
function callOn(app: MemoryApp) {
  return async (userId: string | undefined, method: string, path: string, body?: unknown) => {
    const res = await app.call(userId, method, path, body);
    return { status: res.status, json: (await res.json()) as Json };
  };
}

/**
 * Calls the API as a user and reads the JSON body.
 *
 * @param userId - The caller, or undefined for none.
 * @param method - HTTP method.
 * @param path - Path under /api.
 * @param body - Optional JSON body.
 * @returns The status and the parsed body.
 */
async function call(
  userId: string | undefined,
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; json: Json }> {
  return callOn(api)(userId, method, path, body);
}

/**
 * Creates an order with payments `[amount, method, day, note?]`.
 *
 * @param clientId - Owner client.
 * @param price - Order price.
 * @param pays - Payments to record.
 * @returns The order id.
 */
async function seedOrder(
  clientId: string,
  price: number,
  pays: [number, string, string, string?][],
): Promise<string> {
  const order = await call(USER_A, "POST", "/orders", { clientId, title: "قطعة", pricePiastres: price });
  for (const [amountPiastres, method, paidOn, note] of pays) {
    await call(USER_A, "POST", `/orders/${order.json.id}/payments`, { amountPiastres, method, paidOn, note });
  }
  return order.json.id;
}

beforeAll(async () => {
  api = await createMemoryApp({ clock: { now: () => now } });
  ids.mona = (await call(USER_A, "POST", "/clients", { name: "منى", notes: "تحب القصة الواسعة" })).json.id;
  ids.other = (await call(USER_B, "POST", "/clients", { name: "عميلة أخرى" })).json.id;
  ids.o1 = await seedOrder(ids.mona, 100000, [
    [30000, "cash", "2025-11-02", "عربون"],
    [20000, "instapay", "2025-11-10"],
  ]);
  ids.o2 = await seedOrder(ids.mona, 60000, [[10000, "cash", "2025-10-20"]]);
  await call(USER_A, "POST", "/workshop-profile", {}).catch(() => undefined);
});

describe("preview", () => {
  it("builds the client statement from the period's orders and payments", async () => {
    const { status, json } = await call(USER_A, "POST", "/reports/preview", {
      kind: "client_statement",
      clientId: ids.mona,
      ...PERIOD,
    });
    expect(status).toBe(200);
    expect(json.report.orders?.map((o) => o.id)).toEqual([ids.o1]);
    expect(json.report.payments?.map((p) => p.amountPiastres)).toEqual([30000, 20000]);
    expect(json.report.totals).toEqual({
      pricePiastres: 100000,
      paidPiastres: 50000,
      paidInPeriodPiastres: 50000,
      remainingPiastres: 50000,
    });
    expect(json.report.header.name).toBeTruthy();
  });

  it("leaves out parts that are switched off", async () => {
    const { json } = await call(USER_A, "POST", "/reports/preview", {
      kind: "client_statement",
      clientId: ids.mona,
      ...PERIOD,
      include: { orders: false, totals: false, notes: false },
    });
    expect(json.report.orders).toBeNull();
    expect(json.report.totals).toBeNull();
    expect(json.report.payments?.every((p) => p.note === null)).toBe(true);
  });

  it("does not count a voided payment", async () => {
    const o = await seedOrder(ids.mona, 5000, [[1000, "cash", "2025-11-05"]]);
    const list = await call(USER_A, "GET", `/orders/${o}/payments`);
    const paymentId = (list.json as unknown as { items: { id: string }[] }).items[0]!.id;
    await call(USER_A, "POST", `/order-payments/${paymentId}/void`, { reason: "خطأ" });
    const { json } = await call(USER_A, "POST", "/reports/preview", {
      kind: "client_statement",
      clientId: ids.mona,
      ...PERIOD,
    });
    expect(json.report.totals?.paidInPeriodPiastres).toBe(50000);
  });

  it("returns the newest measurement set on the card, period ignored", async () => {
    const measurements = sizeM;
    await call(USER_A, "POST", "/measurements", { clientId: ids.mona, label: "قديم", measurements });
    await call(USER_A, "POST", "/measurements", { clientId: ids.mona, label: "جديد", measurements });
    const { status, json } = await call(USER_A, "POST", "/reports/preview", {
      kind: "measurement_card",
      clientId: ids.mona,
      ...PERIOD,
    });
    expect(status).toBe(200);
    expect(json.report.set?.label).toBe("جديد");
    expect(json.report.client.notes).toBe("تحب القصة الواسعة");
  });

  it("splits the income by method and month with percents that add up to 100", async () => {
    const { json } = await call(USER_A, "POST", "/reports/preview", { kind: "workshop_income", ...PERIOD });
    expect(json.report.totals).toEqual({ collectedPiastres: 50000, paymentCount: 2 });
    expect(json.report.byMonth).toEqual([{ month: "2025-11", amountPiastres: 50000 }]);
    expect(json.report.byMethod?.reduce((sum, m) => sum + m.percent, 0)).toBe(100);
  });
});

describe("validation and access", () => {
  const bad = (body: unknown) => call(USER_A, "POST", "/reports/preview", body);

  it("refuses team_production, a missing client, a reversed or too long period and unknown include keys", async () => {
    expect((await bad({ kind: "team_production", ...PERIOD })).status).toBe(400);
    expect((await bad({ kind: "client_statement", ...PERIOD })).status).toBe(400);
    expect((await bad({ kind: "workshop_income", clientId: ids.mona, ...PERIOD })).status).toBe(400);
    expect((await bad({ kind: "workshop_income", from: "2025-11-30", to: "2025-11-01" })).status).toBe(400);
    expect((await bad({ kind: "workshop_income", from: "2025-01-01", to: "2026-01-02" })).status).toBe(400);
    expect((await bad({ kind: "workshop_income", ...PERIOD, include: { colour: true } })).status).toBe(400);
    expect((await bad({ kind: "workshop_income", from: "2025-01-01", to: "2025-12-31" })).status).toBe(200);
  });

  it("needs a signed-in caller", async () => {
    expect(
      (await call(undefined, "POST", "/reports/preview", { kind: "workshop_income", ...PERIOD })).status,
    ).toBe(401);
    expect((await call(undefined, "GET", "/reports")).status).toBe(401);
  });

  it("answers 404 for another workshop's client", async () => {
    const preview = await bad({ kind: "client_statement", clientId: ids.other, ...PERIOD });
    expect(preview.status).toBe(404);
    expect(preview.json.code).toBe("NOT_FOUND");
    const before = (await call(USER_A, "GET", "/reports")).json.total;
    expect(
      (await call(USER_A, "POST", "/reports", { kind: "measurement_card", clientId: ids.other, ...PERIOD }))
        .status,
    ).toBe(404);
    expect((await call(USER_A, "GET", "/reports")).json.total).toBe(before);
  });

  it("needs `money` for statements and income but not for the card, and `reports` for everything", async () => {
    const without = async (permission: "money" | "reports") =>
      callOn(
        await createMemoryApp({
          reports: createMemoryReportRepository(createMemoryStore(), { denied: [permission] }),
        }),
      );
    const noMoney = await without("money");
    const client = (await noMoney(USER_A, "POST", "/clients", { name: "س" })).json.id;
    const statement = await noMoney(USER_A, "POST", "/reports/preview", {
      kind: "client_statement",
      clientId: client,
      ...PERIOD,
    });
    expect(statement.status).toBe(403);
    expect(statement.json.code).toBe("FORBIDDEN");
    expect(
      (await noMoney(USER_A, "POST", "/reports/preview", { kind: "workshop_income", ...PERIOD })).status,
    ).toBe(403);
    const card = await noMoney(USER_A, "POST", "/reports/preview", {
      kind: "measurement_card",
      clientId: client,
      ...PERIOD,
    });
    expect(card.status).toBe(200);
    const noReports = await without("reports");
    expect((await noReports(USER_A, "GET", "/reports")).status).toBe(403);
    expect(
      (
        await noReports(USER_A, "POST", "/reports/preview", {
          kind: "measurement_card",
          clientId: client,
          ...PERIOD,
        })
      ).status,
    ).toBe(403);
  });
});

describe("issue, list and open again", () => {
  it("numbers reports 2026/001, 2026/002 and starts each workshop and year again", async () => {
    const first = await call(USER_A, "POST", "/reports", {
      kind: "workshop_income",
      ...PERIOD,
      sentVia: "print",
    });
    const second = await call(USER_A, "POST", "/reports", {
      kind: "client_statement",
      clientId: ids.mona,
      ...PERIOD,
    });
    expect(first.status).toBe(201);
    expect([first.json.number, second.json.number]).toEqual(["2026/001", "2026/002"]);
    expect(first.json.sentVia).toBe("print");
    ids.statement = second.json.id;
    ids.income = first.json.id;
    const b = await call(USER_B, "POST", "/reports", { kind: "workshop_income", ...PERIOD });
    expect(b.json.number).toBe("2026/001");
    ids.bReport = b.json.id;
    now = new Date("2026-12-31T22:30:00Z");
    const next = await call(USER_A, "POST", "/reports", { kind: "workshop_income", ...PERIOD });
    now = new Date("2026-12-16T08:00:00Z");
    expect(next.json.number).toBe("2027/001");
  });

  it("gives parallel requests different, gap-free numbers", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        call(USER_B, "POST", "/reports", { kind: "workshop_income", ...PERIOD }),
      ),
    );
    const numbers = results.map((r) => r.json.number).sort((a, b) => a.localeCompare(b));
    expect(new Set(numbers).size).toBe(10);
    expect(numbers[0]).toBe("2026/002");
    expect(numbers[9]).toBe("2026/011");
  });

  it("lists previous reports newest first with the client name, only the caller's", async () => {
    const { json } = await call(USER_A, "GET", "/reports?limit=2");
    expect(json.items).toHaveLength(2);
    expect(json.items[0]?.number).toBe("2027/001");
    const all = (await call(USER_A, "GET", "/reports?limit=100")).json;
    expect(all.items.find((i) => i.number === "2026/002")?.client?.name).toBe("منى");
    expect(all.total).toBe(3);
  });

  it("reopens a report with today's data but the stored number and period", async () => {
    await seedOrder(ids.mona, 20000, [[7000, "cash", "2025-11-20"]]);
    const { status, json } = await call(USER_A, "GET", `/reports/${ids.statement}`);
    expect(status).toBe(200);
    expect(json.number).toBe("2026/002");
    expect(json.report.totals?.paidInPeriodPiastres).toBe(57000);
  });

  it("answers REPORT_NOT_FOUND for an unknown id and another workshop's report", async () => {
    const other = await call(USER_A, "GET", `/reports/${ids.bReport}`);
    expect(other.status).toBe(404);
    expect(other.json.code).toBe("REPORT_NOT_FOUND");
    expect((await call(USER_A, "GET", "/reports/00000000-0000-4000-8000-000000000000")).status).toBe(404);
  });
});
