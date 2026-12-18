/** Query keys of the payments page, all under the shared prefix so a recorded or voided payment refreshes them (see `PAYMENT_REPORTS_KEY`). */
import { PAYMENT_REPORTS_KEY } from "@/entities/order";
import type { DayRange } from "../model/period";

/**
 * Key of the period summary.
 *
 * @param range - The period's days.
 * @returns The query key.
 */
function summary(range: DayRange): readonly [...typeof PAYMENT_REPORTS_KEY, "summary", DayRange] {
  return [...PAYMENT_REPORTS_KEY, "summary", range] as const;
}

/**
 * Key of one list of movements.
 *
 * @param range - The period's days.
 * @param q - Search text.
 * @param limit - How many rows are asked for.
 * @returns The query key.
 */
function list(
  range: DayRange,
  q: string,
  limit: number,
): readonly [...typeof PAYMENT_REPORTS_KEY, "list", DayRange, string, number] {
  return [...PAYMENT_REPORTS_KEY, "list", range, q, limit] as const;
}

/**
 * Key of the balances per client.
 *
 * @returns The query key.
 */
function outstanding(): readonly [...typeof PAYMENT_REPORTS_KEY, "outstanding"] {
  return [...PAYMENT_REPORTS_KEY, "outstanding"] as const;
}

/** All query keys of the feature. */
export const paymentKeys = { summary, list, outstanding };
