/** Rules of the reports (FR-WS-12, ADR-449): report numbers, the year and month keys of a period, the client statement and the income split. All days are Cairo `YYYY-MM-DD` strings. */
import {
  ORDER_PAYMENT_METHODS,
  type OrderPaymentMethod,
  type ClientStatement,
  type OrderStage,
  type ReportInclude,
  type WorkshopIncome,
} from "@tafsila/schemas";
import { methodSplit, monthStart } from "./payment-reports";

/** Digits a sequence number is padded to (`2026/001`); a longer number is written as it is. */
const SEQ_DIGITS = 3;
/** Length of a year and of a `YYYY-MM` key. */
const YEAR_LENGTH = 4;
const MONTH_KEY_LENGTH = 7;

/** One order of a client, with the day it was created (Cairo). */
export interface LedgerOrder {
  readonly id: string;
  readonly number: number;
  readonly title: string;
  readonly stage: OrderStage;
  readonly createdOn: string;
  readonly pricePiastres: number;
}

/** One live payment of one of the client's orders. */
export interface LedgerPayment {
  readonly id: string;
  readonly orderId: string;
  readonly paidOn: string;
  readonly method: OrderPaymentMethod;
  readonly amountPiastres: number;
  readonly note: string | null;
}

/** Everything a client statement reads: her orders and the live payments on them. */
export interface ClientLedger {
  readonly orders: readonly LedgerOrder[];
  readonly payments: readonly LedgerPayment[];
}

/** Live payments of one day and method, summed (the shape the payment reports already read). */
export interface CollectedDay {
  readonly paidOn: string;
  readonly method: OrderPaymentMethod;
  readonly amountPiastres: number;
  readonly count: number;
}

/**
 * Writes a report number: the year, a slash and the sequence padded to three digits.
 *
 * @param year - Cairo year of the issue day.
 * @param seq - Sequence within the workshop and year, from 1.
 * @returns Text like `2026/001`; above 999 the digits just grow (`2026/1000`).
 */
export function formatReportNumber(year: number, seq: number): string {
  return `${year}/${String(seq).padStart(SEQ_DIGITS, "0")}`;
}

/**
 * The year a day belongs to.
 *
 * @param day - A Cairo day.
 * @returns The four-digit year.
 */
export function yearOf(day: string): number {
  return Number(day.slice(0, YEAR_LENGTH));
}

/**
 * The month keys a period touches, oldest first.
 *
 * @param from - First day.
 * @param to - Last day.
 * @returns Keys like `2026-12`, one per calendar month from `from`'s month to `to`'s month.
 */
export function monthsBetween(from: string, to: string): string[] {
  const last = to.slice(0, MONTH_KEY_LENGTH);
  const keys: string[] = [];
  for (let back = 0; ; back += 1) {
    const key = monthStart(from, -back).slice(0, MONTH_KEY_LENGTH);
    if (key > last) return keys;
    keys.push(key);
  }
}

/**
 * Builds the client statement parts: orders created or paid inside the period, the payments of the period and the totals.
 * `remaining` is the price minus every live payment to date, so it matches the payments page.
 *
 * @param ledger - The client's orders and live payments.
 * @param from - First day of the period.
 * @param to - Last day of the period.
 * @param include - Parts to show; a part that is off comes back as null.
 * @returns The three parts of a client statement.
 */
export function buildStatement(
  ledger: ClientLedger,
  from: string,
  to: string,
  include: ReportInclude,
): Pick<ClientStatement, "orders" | "payments" | "totals"> {
  const periodPayments = ledger.payments.filter((payment) => payment.paidOn >= from && payment.paidOn <= to);
  const touched = new Set(periodPayments.map((payment) => payment.orderId));
  const listed = ledger.orders
    .filter((order) => (order.createdOn >= from && order.createdOn <= to) || touched.has(order.id))
    .map((order) => {
      const paid = ledger.payments
        .filter((payment) => payment.orderId === order.id)
        .reduce((sum, payment) => sum + payment.amountPiastres, 0);
      return { ...order, paidPiastres: paid, remainingPiastres: Math.max(0, order.pricePiastres - paid) };
    })
    .sort((a, b) => a.createdOn.localeCompare(b.createdOn) || a.number - b.number);
  const numbers = new Map(listed.map((order) => [order.id, order.number]));
  const payments = periodPayments
    .filter((payment) => numbers.has(payment.orderId))
    .sort((a, b) => a.paidOn.localeCompare(b.paidOn) || a.id.localeCompare(b.id))
    .map((payment) => ({
      id: payment.id,
      orderId: payment.orderId,
      orderNumber: numbers.get(payment.orderId) ?? 0,
      paidOn: payment.paidOn,
      method: payment.method,
      amountPiastres: payment.amountPiastres,
      note: include.notes ? payment.note : null,
    }));
  return {
    orders: include.orders ? listed : null,
    payments: include.payments ? payments : null,
    totals: include.totals
      ? {
          pricePiastres: listed.reduce((total, order) => total + order.pricePiastres, 0),
          paidPiastres: listed.reduce((total, order) => total + order.paidPiastres, 0),
          paidInPeriodPiastres: payments.reduce((total, payment) => total + payment.amountPiastres, 0),
          remainingPiastres: listed.reduce((total, order) => total + order.remainingPiastres, 0),
        }
      : null,
  };
}

/**
 * Builds the workshop income parts from the per-day sums of the period.
 *
 * @param rows - Live payments summed per day and method (any days; only the period counts).
 * @param from - First day of the period.
 * @param to - Last day of the period.
 * @param include - Parts to show; a part that is off comes back as null.
 * @returns The totals, the split by method (percents add up to 100) and the amount per month.
 */
export function buildIncome(
  rows: readonly CollectedDay[],
  from: string,
  to: string,
  include: ReportInclude,
): Pick<WorkshopIncome, "totals" | "byMethod" | "byMonth"> {
  const inPeriod = rows.filter((row) => row.paidOn >= from && row.paidOn <= to);
  const perMethod: Partial<Record<OrderPaymentMethod, number>> = {};
  for (const row of inPeriod) perMethod[row.method] = (perMethod[row.method] ?? 0) + row.amountPiastres;
  const percents = methodSplit(perMethod);
  return {
    totals: include.totals
      ? {
          collectedPiastres: inPeriod.reduce((sum, row) => sum + row.amountPiastres, 0),
          paymentCount: inPeriod.reduce((sum, row) => sum + row.count, 0),
        }
      : null,
    byMethod: include.payments
      ? ORDER_PAYMENT_METHODS.map((method) => ({
          method,
          amountPiastres: perMethod[method] ?? 0,
          percent: percents[method],
        }))
      : null,
    byMonth: include.payments
      ? monthsBetween(from, to).map((month) => ({
          month,
          amountPiastres: inPeriod
            .filter((row) => row.paidOn.startsWith(month))
            .reduce((sum, row) => sum + row.amountPiastres, 0),
        }))
      : null,
  };
}
