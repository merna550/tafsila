/** The period switch of the payments page as Cairo calendar days, matching the summary API's own day rules. */

/** The periods the switch offers. */
export const PERIODS = ["month", "threeMonths", "year"] as const;

/** One period of the switch. */
export type Period = (typeof PERIODS)[number];

/** A period as the `from` and `to` days the API takes (both `YYYY-MM-DD`, both included). */
export interface DayRange {
  /** First day. */
  readonly from: string;
  /** Last day. */
  readonly to: string;
}

/** Where the year, the month and the day sit in a `YYYY-MM-DD` text. */
const YEAR_END = 4;
const MONTH_START = 5;
const MONTH_END = 7;
/** Months in a year. */
const MONTHS_IN_YEAR = 12;

/** Months a period reaches back, counting this month. */
const MONTHS_BACK: Readonly<Record<Period, number>> = { month: 1, threeMonths: 3, year: MONTHS_IN_YEAR };

/**
 * Today's calendar day in Cairo (the day the API calls today).
 *
 * @param now - The current moment.
 * @returns `YYYY-MM-DD`.
 */
export function cairoToday(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Turns a period into days: this month is the first of the month to today, 3 months starts at the first of the month two
 * months back, the year is the calendar year to date (ADR 447).
 *
 * @param period - The chosen period.
 * @param now - The current moment.
 * @returns The first and last day.
 */
export function periodRange(period: Period, now: Date): DayRange {
  const to = cairoToday(now);
  const year = Number(to.slice(0, YEAR_END));
  const month = Number(to.slice(MONTH_START, MONTH_END));
  if (period === "year") return { from: `${String(year)}-01-01`, to };
  const index = year * MONTHS_IN_YEAR + (month - 1) - (MONTHS_BACK[period] - 1);
  const fromYear = Math.floor(index / MONTHS_IN_YEAR);
  const fromMonth = (index % MONTHS_IN_YEAR) + 1;
  return { from: `${String(fromYear)}-${String(fromMonth).padStart(2, "0")}-01`, to };
}
