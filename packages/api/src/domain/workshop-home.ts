/** Pure rules of the workshop home: the week (Saturday start, Cairo days) and the change against last month. */

/** Days of a week. */
const DAYS_IN_WEEK = 7;
/** `Date#getUTCDay` of a Saturday. */
const SATURDAY = 6;
/** Milliseconds in a day. */
const MS_PER_DAY = 86_400_000;
/** Percent factor. */
const PERCENT = 100;

/**
 * The Saturday on or before a Cairo day: the workshop week starts on Saturday (ADR-448).
 *
 * @param day - A Cairo day, `YYYY-MM-DD`.
 * @returns The first day of that day's week.
 * @example
 * weekStart("2026-12-17"); // "2026-12-12" (a Thursday; the Saturday before)
 */
export function weekStart(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  const back = (date.getUTCDay() - SATURDAY + DAYS_IN_WEEK) % DAYS_IN_WEEK;
  return new Date(date.getTime() - back * MS_PER_DAY).toISOString().slice(0, "YYYY-MM-DD".length);
}

/**
 * The change of this month's collection against last month's, in whole percent.
 *
 * @param thisMonth - Collected this month, piastres.
 * @param lastMonth - Collected last month, piastres.
 * @returns A whole percent (negative when down), or null when last month collected nothing.
 */
export function changePercent(thisMonth: number, lastMonth: number): number | null {
  if (lastMonth <= 0) return null;
  return Math.round(((thisMonth - lastMonth) / lastMonth) * PERCENT);
}
