/** Pure view-models of the workshop home: greeting, date line, change text, chart bars and the chart's text alternative. */
import type { WorkshopHome } from "@tafsila/schemas";
import type { DateLocale } from "@/shared/format";

/** Hour (0-23) the morning greeting ends. */
const NOON = 12;
/** Hour the evening greeting starts. */
const EVENING = 18;
/** Share of the chart's height the tallest bar may take, so its value label fits above it. */
const TALLEST_BAR_PERCENT = 86;
/** Year used only if a month key is malformed (the API guarantees `YYYY-MM`). */
const EPOCH_YEAR = 1970;
/** Decimals kept in a bar label: one, so 48 200 EGP reads 48.2. */
const LABEL_DECIMAL_FACTOR = 10;
/** Thousand piastres-to-pounds divisor of the chart's unit ("thousand EGP"). */
const PIASTRES_PER_THOUSAND_POUNDS = 100_000;

/** Which greeting to show. */
export type Greeting = "morning" | "afternoon" | "evening";

/**
 * Picks the greeting from the hour of the visitor's clock.
 *
 * @param hour - Hour of the day, 0 to 23.
 * @returns Morning before noon, afternoon until six, evening after.
 */
export function greetingFor(hour: number): Greeting {
  if (hour < NOON) return "morning";
  return hour < EVENING ? "afternoon" : "evening";
}

/**
 * Formats today as weekday, day and month ("السبت 14 نوفمبر"), Western digits, Gregorian.
 *
 * @param now - The current time.
 * @param locale - App language.
 * @returns The date line.
 */
export function formatToday(now: Date, locale: DateLocale): string {
  return new Intl.DateTimeFormat(`${locale}-u-ca-gregory-nu-latn`, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Africa/Cairo",
  }).format(now);
}

/** What the change line under "collected" says. */
export type ChangeDirection = "up" | "down" | "same" | "none";

/**
 * Describes the change against last month.
 *
 * @param change - Whole percent, or null when last month collected nothing.
 * @returns The direction and the size without sign.
 */
export function describeChange(change: number | null): { direction: ChangeDirection; percent: number } {
  if (change === null) return { direction: "none", percent: 0 };
  if (change === 0) return { direction: "same", percent: 0 };
  return { direction: change > 0 ? "up" : "down", percent: Math.abs(change) };
}

/** One bar of the chart. */
export interface ChartBar {
  /** Month key, `YYYY-MM`. */
  readonly month: string;
  /** Collected piastres. */
  readonly piastres: number;
  /** Bar height as a percent of the chart area (0 for no money). */
  readonly heightPercent: number;
  /** True for the current month (the last one). */
  readonly current: boolean;
}

/**
 * Scales the six months to bar heights; the biggest month is the tallest, an empty series has flat bars.
 *
 * @param monthly - The six months, oldest first.
 * @returns One bar per month.
 */
export function chartBars(monthly: NonNullable<WorkshopHome["monthly"]>): ChartBar[] {
  const max = Math.max(...monthly.map((m) => m.collectedPiastres));
  return monthly.map((m, index) => ({
    month: m.month,
    piastres: m.collectedPiastres,
    heightPercent: max === 0 ? 0 : Math.round((m.collectedPiastres / max) * TALLEST_BAR_PERCENT),
    current: index === monthly.length - 1,
  }));
}

/**
 * Names a month key in the page language ("نوفمبر", "November").
 *
 * @param month - Key like `2026-11`.
 * @param locale - App language.
 * @param style - "long", or "short" ("Nov") where six names share a phone's width; Arabic has one form.
 * @returns The month name.
 */
export function monthName(month: string, locale: DateLocale, style: "long" | "short" = "long"): string {
  const [year, number] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(`${locale}-u-ca-gregory-nu-latn`, { month: style, timeZone: "UTC" }).format(
    new Date(Date.UTC(year ?? EPOCH_YEAR, (number ?? 1) - 1, 1)),
  );
}

/**
 * Shortens piastres to thousands of pounds for a bar label ("48.2").
 *
 * @param piastres - Whole piastres.
 * @returns A number with at most one decimal.
 */
export function thousandsOf(piastres: number): number {
  return Math.round((piastres / PIASTRES_PER_THOUSAND_POUNDS) * LABEL_DECIMAL_FACTOR) / LABEL_DECIMAL_FACTOR;
}
