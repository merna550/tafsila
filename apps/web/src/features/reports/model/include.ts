/** Which "include" switches each report kind has, and how they become the API's `include` object. */
import type { ReportInclude, ReportKind } from "@tafsila/schemas";

/** One switch of the form. */
export type IncludeKey = keyof ReportInclude;

/** The switches that change each kind of report (an unlisted part always shows). */
export const INCLUDE_KEYS: Readonly<Record<ReportKind, readonly IncludeKey[]>> = {
  client_statement: ["orders", "payments", "totals", "notes"],
  measurement_card: ["notes"],
  workshop_income: ["payments", "totals"],
};

/** Every part on, the starting point of the form. */
export const ALL_INCLUDED: ReportInclude = { orders: true, payments: true, totals: true, notes: true };

/**
 * Tells whether the report kind shows money, which needs the `money` permission as well as `reports`.
 *
 * @param kind - The report kind.
 * @returns True for the statement and the income report.
 */
export function isMoneyKind(kind: ReportKind): boolean {
  return kind !== "measurement_card";
}
