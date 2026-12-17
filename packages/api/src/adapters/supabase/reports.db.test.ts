/** Report numbering and access against local Supabase (`pnpm db:reset`; run with `pnpm --filter @tafsila/api test:db`). */
import { loadDatabaseUrl } from "@tafsila/config";
import { describe, expect, it } from "vitest";
import type { ReportInclude } from "@tafsila/schemas";
import type { NewReport } from "../../ports/report-repository";
import type { AuthContext } from "../../ports/token-verifier";
import { createReportRepository } from "./report-repository";
import { createWithUser } from "./with-user";

const URL = loadDatabaseUrl() ?? "postgresql://api_app:api_app_local_only@127.0.0.1:54322/postgres";
const TRIAL = "00000000-0000-4000-8000-000000000001";
const PRO = "00000000-0000-4000-8000-000000000002";
/** A client of the pro workshop (seed.sql). */
const PRO_CLIENT = "00000000-0000-4000-8000-0000000000b1";
const PARALLEL = 20;
const ALL: ReportInclude = { orders: true, payments: true, totals: true, notes: true };

const reports = createReportRepository(createWithUser(URL));
const as = (userId: string): AuthContext => ({
  userId,
  role: "user",
  claims: { sub: userId, role: "authenticated" },
});
const trial = as(TRIAL);
const pro = as(PRO);
/** The next year to use: a start taken from the clock and 2 steps per call, so runs and tests never share a counter (the log is never deleted). */
let yearCursor = 2100 + (Date.now() % 400) * 2;

/**
 * Hands out a year no other test or run has used.
 *
 * @returns The year, and the next one stays free for a second counter.
 */
function freshYear(): number {
  yearCursor += 2;
  return yearCursor;
}

/**
 * A workshop income report of one day.
 *
 * @param year - Number year.
 * @returns The report to log.
 */
const income = (year: number): NewReport => ({
  year,
  kind: "workshop_income",
  clientId: null,
  from: "2026-12-01",
  to: "2026-12-31",
  include: ALL,
  sentVia: null,
});

describe("report numbers on local Supabase", () => {
  it("gives parallel requests of one workshop distinct numbers 1..20", async () => {
    const year = freshYear();
    const issued = await Promise.all(
      Array.from({ length: PARALLEL }, () => reports.issue(trial, income(year))),
    );
    const seqs = issued.map((report) => report.seq).sort((a, b) => a - b);
    expect(seqs).toEqual(Array.from({ length: PARALLEL }, (_, i) => i + 1));
  });

  it("starts each workshop and each year at 1", async () => {
    const year = freshYear();
    expect((await reports.issue(trial, income(year))).seq).toBe(1);
    expect((await reports.issue(pro, income(year))).seq).toBe(1);
    expect((await reports.issue(trial, income(year))).seq).toBe(2);
    expect((await reports.issue(trial, income(year + 1))).seq).toBe(1);
  });

  it("takes no number when the insert fails (another workshop's client)", async () => {
    const year = freshYear();
    await reports.issue(trial, income(year));
    await expect(
      reports.issue(trial, { ...income(year), kind: "client_statement", clientId: PRO_CLIENT }),
    ).rejects.toThrow();
    expect((await reports.issue(trial, income(year))).seq).toBe(2);
  });
});

describe("report access on local Supabase", () => {
  it("shows a report only to its workshop", async () => {
    const mine = await reports.issue(trial, income(freshYear()));
    expect((await reports.get(trial, mine.id))?.id).toBe(mine.id);
    expect(await reports.get(pro, mine.id)).toBeUndefined();
    const proPage = await reports.list(pro, { limit: 100, offset: 0 });
    expect(proPage.rows.some((row) => row.id === mine.id)).toBe(false);
  });

  it("lists newest first", async () => {
    const year = freshYear();
    await reports.issue(trial, income(year));
    const last = await reports.issue(trial, income(year));
    const page = await reports.list(trial, { limit: 1, offset: 0 });
    expect(page.rows[0]?.id).toBe(last.id);
  });

  it("says the caller holds `reports` and `money`", async () => {
    expect(await reports.can(trial, "reports")).toBe(true);
    expect(await reports.can(trial, "money")).toBe(true);
  });
});
