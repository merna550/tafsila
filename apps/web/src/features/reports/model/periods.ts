/** The period of a report as Cairo calendar days: the four presets of the screen and the checks the API also makes (ADR-454). */
import { MAX_REPORT_DAYS } from "@tafsila/schemas";

/** The presets the screen offers. */
export const PRESETS = ["lastMonth", "threeMonths", "thisYear", "sinceFirstOrder"] as const;

/** One preset. */
export type PresetKey = (typeof PRESETS)[number];

/** A period as the `from` and `to` days the API takes (both `YYYY-MM-DD`, both included). */
export interface DayRange {
  /** First day. */
  readonly from: string;
  /** Last day. */
  readonly to: string;
}

/** What a preset resolved to. */
export interface PresetResult {
  /** The days. */
  readonly range: DayRange;
  /** True when "since the first order" was cut down to the longest period a report may cover. */
  readonly capped: boolean;
}

/** Why a period cannot be used, or null when it can. */
export type PeriodProblem = "missing" | "order" | "tooLong" | null;

/** Where the year, the month and the day sit in a `YYYY-MM-DD` text. */
const YEAR_END = 4;
const MONTH_START = 5;
const MONTH_END = 7;
const DAY_END = 10;
/** Milliseconds in a day. */
const DAY_MS = 86_400_000;

/**
 * Writes a year and a month index (0-based, may overflow) as the first day of that month.
 *
 * @param year - The year.
 * @param monthIndex - Months since January of `year`; negative or above 11 rolls into other years.
 * @returns `YYYY-MM-01`.
 */
function firstOfMonth(year: number, monthIndex: number): string {
  const date = new Date(Date.UTC(year, monthIndex, 1));
  return date.toISOString().slice(0, DAY_END);
}

/**
 * Moves a day by a number of days.
 *
 * @param day - `YYYY-MM-DD`.
 * @param days - Days to add (negative goes back).
 * @returns `YYYY-MM-DD`.
 */
export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, DAY_END);
}

/**
 * Turns a preset into days (ADR-454): last month is the whole previous calendar month, 3 months starts at the first of the
 * month two months back, this year is January 1st to today, and since the first order starts at the day of the oldest order.
 *
 * @param preset - The chosen preset.
 * @param today - Today in Cairo (`YYYY-MM-DD`).
 * @param firstOrderDay - Day of the oldest order, or null when there is none.
 * @returns The days, and whether "since the first order" was capped.
 */
export function presetRange(preset: PresetKey, today: string, firstOrderDay: string | null): PresetResult {
  const year = Number(today.slice(0, YEAR_END));
  const monthIndex = Number(today.slice(MONTH_START, MONTH_END)) - 1;
  if (preset === "lastMonth") {
    const from = firstOfMonth(year, monthIndex - 1);
    return { range: { from, to: addDays(firstOfMonth(year, monthIndex), -1) }, capped: false };
  }
  if (preset === "threeMonths") return { range: { from: firstOfMonth(year, monthIndex - 2), to: today }, capped: false };
  if (preset === "thisYear") return { range: { from: `${String(year)}-01-01`, to: today }, capped: false };
  const earliest = addDays(today, -(MAX_REPORT_DAYS - 1));
  const first = firstOrderDay ?? today;
  return first < earliest
    ? { range: { from: earliest, to: today }, capped: true }
    : { range: { from: first, to: today }, capped: false };
}

/**
 * Checks a period the way the API does, so the screen can say what is wrong before asking.
 *
 * @param range - The typed days (empty text when a date is missing).
 * @returns The problem, or null.
 */
export function periodProblem(range: DayRange): PeriodProblem {
  if (range.from === "" || range.to === "") return "missing";
  if (range.from > range.to) return "order";
  const length = Math.round((Date.parse(`${range.to}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`)) / DAY_MS) + 1;
  return length > MAX_REPORT_DAYS ? "tooLong" : null;
}
