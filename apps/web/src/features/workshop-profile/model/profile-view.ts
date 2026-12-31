/** Read-only formatting of the profile for the view: ranges as text. Pure functions. */
import type { WorkshopProfile } from "@tafsila/schemas";

/** Piastres in one pound. */
const PIASTRES = 100;

/** Formats a number in the page language. */
type FormatNumber = (value: number) => string;

/**
 * Joins a minimum and a maximum into "a – b" (one of them alone when the other is missing).
 *
 * @param low - Minimum or null.
 * @param high - Maximum or null.
 * @param format - Number formatter.
 * @returns The text, or null when both are missing.
 */
function range(low: number | null, high: number | null, format: FormatNumber): string | null {
  if (low === null && high === null) return null;
  if (low === null || high === null || low === high) return format((low ?? high) as number);
  return `${format(low)} – ${format(high)}`;
}

/**
 * The price range in pounds with its unit.
 *
 * @param profile - The profile.
 * @param format - Number formatter.
 * @param unit - Currency label.
 * @returns The text, or null when no price is set.
 */
export function formatPrice(profile: WorkshopProfile, format: FormatNumber, unit: string): string | null {
  const { priceMinPiastres: low, priceMaxPiastres: high } = profile;
  const text = range(low === null ? null : low / PIASTRES, high === null ? null : high / PIASTRES, format);
  return text === null ? null : `${text} ${unit}`;
}

/**
 * The usual lead time in days with its unit.
 *
 * @param profile - The profile.
 * @param format - Number formatter.
 * @param unit - Days label.
 * @returns The text, or null when no lead time is set.
 */
export function formatLead(profile: WorkshopProfile, format: FormatNumber, unit: string): string | null {
  const text = range(profile.leadDaysMin, profile.leadDaysMax, format);
  return text === null ? null : `${text} ${unit}`;
}
