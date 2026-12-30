/** The rows of the versions list, from the stored versions (issue #575). */
import type { DocumentVersionKind, PatternDocumentVersion } from "@tafsila/schemas";
import {
  cairoToday,
  formatCairoDate,
  formatCairoTime,
  formatRelativeTime,
  type DateLocale,
} from "@/shared/format";

/** One version as the list shows it. */
export interface VersionRow {
  /** Version id. */
  readonly id: string;
  /** The number the user sees. */
  readonly versionNo: number;
  /** Why it exists. */
  readonly kind: DocumentVersionKind;
  /** When it was made: how long ago today, yesterday with the time, or the day with the time. */
  readonly when: string;
  /** Whether it may be deleted: the first state always stays. */
  readonly canDelete: boolean;
}

/** One day, in milliseconds. */
const DAY_MS = 86_400_000;
/** A version from last night still says how many hours ago: six hours, in milliseconds. */
const RECENT_MS = 21_600_000;

/**
 * Says when a version was made.
 *
 * @param date - The moment.
 * @param now - The current time.
 * @param locale - App language.
 * @returns For example "12 minutes ago", "yesterday 09:40" or "December 16 09:40", in Cairo time.
 */
export function versionTime(date: Date, now: Date, locale: DateLocale): string {
  const day = cairoToday(date);
  if (day === cairoToday(now) || now.getTime() - date.getTime() < RECENT_MS)
    return formatRelativeTime(date, now, locale);
  const dayBefore = new Date(now.getTime() - DAY_MS);
  const dayText =
    day === cairoToday(dayBefore)
      ? formatRelativeTime(dayBefore, now, locale)
      : formatCairoDate(date, locale);
  return `${dayText} ${formatCairoTime(date, locale)}`;
}

/**
 * Builds the rows.
 *
 * @param versions - The versions, newest first.
 * @param now - The current time.
 * @param locale - App language.
 * @returns One row for each, in the same order.
 */
export function toVersionRows(
  versions: readonly PatternDocumentVersion[],
  now: Date,
  locale: DateLocale,
): readonly VersionRow[] {
  return versions.map(({ id, versionNo, kind, createdAt }) => ({
    id,
    versionNo,
    kind,
    when: versionTime(new Date(createdAt), now, locale),
    canDelete: kind !== "start",
  }));
}
