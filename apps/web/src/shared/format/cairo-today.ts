/** Today's calendar day in Cairo, the day the API calls "today". */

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
