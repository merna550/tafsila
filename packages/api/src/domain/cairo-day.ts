/** Calendar days in Cairo time (the workshop's day), shared by the design title and the order appointment filter. */

/** Formats a date as `YYYY-MM-DD` (the en-CA layout) in Cairo time. */
const CAIRO_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * The Cairo calendar day of an instant.
 *
 * @param instant - A moment in time.
 * @returns The day as `YYYY-MM-DD`.
 * @example
 * cairoDay(new Date("2026-12-19T22:30:00Z")); // "2026-12-20" (UTC+2)
 */
export function cairoDay(instant: Date): string {
  return CAIRO_DATE.format(instant);
}
