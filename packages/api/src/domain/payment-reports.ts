/** Rules of the payment reports (FR-WS-09, ADR-410 point 5, ADR-438): status, lateness, method split and month keys. All days are Cairo `YYYY-MM-DD` strings. */
import {
  ORDER_PAYMENT_METHODS,
  type MethodSplit,
  type OrderPaymentMethod,
  type PaymentStatus,
} from "@tafsila/schemas";

/** Milliseconds in a day. */
const DAY_MS = 86_400_000;
/** Total of the method split, in percent. */
const PERCENT_TOTAL = 100;
/** Months in a year, and the length of a year and month in a `YYYY-MM` key. */
const MONTHS_IN_YEAR = 12;
const YEAR_LENGTH = 4;
const MONTH_END = 7;
/** Where the month sits in a `YYYY-MM-DD` day. */
const MONTH_FROM = 5;

/**
 * What a payment was for its order.
 *
 * @param priorPaid - Live payments of the order before this one.
 * @param amount - This payment.
 * @param price - The order price.
 * @returns `full` when it completes the price, else `deposit` for the first payment, else `partial`.
 */
export function paymentStatus(priorPaid: number, amount: number, price: number): PaymentStatus {
  if (priorPaid + amount >= price) return "full";
  return priorPaid === 0 ? "deposit" : "partial";
}

/**
 * Whole days from one day to another.
 *
 * @param from - Earlier day.
 * @param to - Later day.
 * @returns The difference, negative when `to` is before `from`.
 */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/**
 * The late rule: remaining above 0 and (the due date passed or the order is delivered).
 *
 * @param order - Stage, due date and remainder.
 * @param today - Today in Cairo.
 * @returns True when the money is late.
 */
export function isLatePayment(
  order: { stage: string; dueDate: string | null; remainingPiastres: number },
  today: string,
): boolean {
  if (order.remainingPiastres <= 0) return false;
  return order.stage === "delivered" || (order.dueDate !== null && order.dueDate < today);
}

/**
 * Days since the due date; 0 when there is no date or it has not passed (a delivered order with a future date).
 *
 * @param dueDate - Due day or null.
 * @param today - Today in Cairo.
 * @returns Whole days late.
 */
export function daysLate(dueDate: string | null, today: string): number {
  return dueDate === null ? 0 : Math.max(0, daysBetween(dueDate, today));
}

/**
 * Turns amounts per method into whole percents that add up to 100 (largest remainder; ties go to the earlier method).
 *
 * @param amounts - Piastres per method; missing methods count as 0.
 * @returns Percent per method; all 0 when nothing was collected.
 */
export function methodSplit(amounts: Partial<Record<OrderPaymentMethod, number>>): MethodSplit {
  const total = ORDER_PAYMENT_METHODS.reduce((sum, method) => sum + (amounts[method] ?? 0), 0);
  const shares = ORDER_PAYMENT_METHODS.map((method, index) => {
    const exact = total === 0 ? 0 : ((amounts[method] ?? 0) * PERCENT_TOTAL) / total;
    return { method, index, floor: Math.floor(exact), rest: exact - Math.floor(exact) };
  });
  let missing = total === 0 ? 0 : PERCENT_TOTAL - shares.reduce((sum, share) => sum + share.floor, 0);
  const byRest = [...shares].sort((a, b) => b.rest - a.rest || a.index - b.index);
  const bonus = new Set<OrderPaymentMethod>();
  for (const share of byRest) {
    if (missing === 0) break;
    bonus.add(share.method);
    missing -= 1;
  }
  return Object.fromEntries(
    shares.map((share) => [share.method, share.floor + (bonus.has(share.method) ? 1 : 0)]),
  ) as MethodSplit;
}

/**
 * The first day of the month that is `back` months before a day's month.
 *
 * @param day - A Cairo day.
 * @param back - Months to go back (0 = the day's own month).
 * @returns The first day of that month.
 */
export function monthStart(day: string, back: number): string {
  const year = Number(day.slice(0, YEAR_LENGTH));
  const index = year * MONTHS_IN_YEAR + (Number(day.slice(MONTH_FROM, MONTH_END)) - 1) - back;
  const month = (index % MONTHS_IN_YEAR) + 1;
  return `${Math.floor(index / MONTHS_IN_YEAR)}-${String(month).padStart(2, "0")}-01`;
}

/**
 * The `count` month keys ending at a day's month, oldest first.
 *
 * @param day - A Cairo day.
 * @param count - How many months.
 * @returns Keys like `2026-12`.
 */
export function lastMonths(day: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => monthStart(day, count - 1 - i).slice(0, MONTH_END));
}
