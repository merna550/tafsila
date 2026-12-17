/** Report repository port: the log of issued reports, the numbering, and the reads only reports need. Every method acts for `ctx` only (RLS in the database). */
import type { ReportInclude, ReportKind } from "@tafsila/schemas";
import type { ClientLedger } from "../domain/reports";
import type { AuthContext } from "./token-verifier";

/** Permissions a report checks before it reads anything. */
export type ReportPermission = "reports" | "money";

/** How an issued report was sent. */
export type ReportSentVia = "whatsapp" | "print";

/** A report as logged: the fixed number, period and options; the data is regenerated on read. */
export interface StoredReport {
  readonly id: string;
  readonly year: number;
  readonly seq: number;
  readonly kind: ReportKind;
  readonly clientId: string | null;
  readonly from: string;
  readonly to: string;
  readonly include: ReportInclude;
  readonly sentVia: ReportSentVia | null;
  readonly createdAt: string;
}

/** What the service hands over to log a report; the repository chooses the sequence number. */
export interface NewReport {
  readonly year: number;
  readonly kind: ReportKind;
  readonly clientId: string | null;
  readonly from: string;
  readonly to: string;
  readonly include: ReportInclude;
  readonly sentVia: ReportSentVia | null;
}

/** A logged report with the name of its client, for the list of previous reports. */
export interface StoredReportWithClient extends StoredReport {
  readonly clientName: string | null;
}

/** Logs reports and reads what a client statement needs. */
export interface ReportRepository {
  /**
   * Tells whether the caller holds a workshop permission.
   *
   * @param ctx - Verified caller.
   * @param permission - `reports`, or `money` for the parts with amounts.
   * @returns True when allowed.
   */
  can(ctx: AuthContext, permission: ReportPermission): Promise<boolean>;
  /**
   * Reads a client's orders and the live payments on them.
   *
   * @param ctx - Verified caller.
   * @param clientId - Client id.
   * @returns The ledger (empty lists for a client without orders).
   */
  clientLedger(ctx: AuthContext, clientId: string): Promise<ClientLedger>;
  /**
   * Logs a report with the next number of its workshop and year, in one transaction.
   *
   * @param ctx - Verified caller.
   * @param input - The report to log.
   * @returns The stored report with its sequence number.
   */
  issue(ctx: AuthContext, input: NewReport): Promise<StoredReport>;
  /**
   * Lists logged reports, newest first.
   *
   * @param ctx - Verified caller.
   * @param page - Paging.
   * @returns One page and the total.
   */
  list(
    ctx: AuthContext,
    page: { limit: number; offset: number },
  ): Promise<{ rows: StoredReportWithClient[]; total: number }>;
  /**
   * Reads one logged report.
   *
   * @param ctx - Verified caller.
   * @param id - Report id.
   * @returns The report, or undefined when missing or not the caller's.
   */
  get(ctx: AuthContext, id: string): Promise<StoredReport | undefined>;
}
