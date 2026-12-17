/** Date and time in Cairo for messages sent to clients: Western digits, Gregorian calendar (NFR-06). */
import type { DateLocale } from "./format-relative-time";

/** Time zone of the workshops (Egypt first). */
const CAIRO = "Africa/Cairo";

/**
 * Builds the `Intl` locale tag: Gregorian calendar and Western digits for both languages.
 *
 * @param locale - App language.
 * @returns A BCP 47 tag with Unicode extensions.
 */
function intlTag(locale: DateLocale): string {
  return `${locale}-u-ca-gregory-nu-latn`;
}

/**
 * Formats the Cairo calendar day of a moment ("15 ديسمبر", "15 December").
 *
 * @param date - The moment.
 * @param locale - App language.
 * @returns Day and month name.
 */
export function formatCairoDate(date: Date, locale: DateLocale): string {
  return new Intl.DateTimeFormat(intlTag(locale), { day: "numeric", month: "long", timeZone: CAIRO }).format(
    date,
  );
}

/**
 * Formats the Cairo wall-clock time of a moment on a 24-hour clock ("23:30").
 *
 * @param date - The moment.
 * @param locale - App language.
 * @returns Hours and minutes.
 */
export function formatCairoTime(date: Date, locale: DateLocale): string {
  return new Intl.DateTimeFormat(intlTag(locale), {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: CAIRO,
  }).format(date);
}

/**
 * Formats a calendar day given as `YYYY-MM-DD` ("15 ديسمبر", "15 December"); the day is read at noon UTC, which is the same day in Cairo all year.
 *
 * @param day - The day text.
 * @param locale - App language.
 * @returns Day and month name.
 */
export function formatCairoDay(day: string, locale: DateLocale): string {
  return formatCairoDate(new Date(`${day}T12:00:00Z`), locale);
}
