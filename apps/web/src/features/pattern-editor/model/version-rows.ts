/** The rows of the versions list, from the stored versions (issue #575). */
import type { DocumentVersionKind, PatternDocumentVersion } from "@tafsila/schemas";
import { formatCairoDate, formatCairoTime, type DateLocale } from "@/shared/format";

/** One version as the list shows it. */
export interface VersionRow {
  /** Version id. */
  readonly id: string;
  /** The number the user sees. */
  readonly versionNo: number;
  /** Why it exists. */
  readonly kind: DocumentVersionKind;
  /** The Cairo day it was made. */
  readonly day: string;
  /** The Cairo time it was made. */
  readonly time: string;
  /** Whether it may be deleted: the first state always stays. */
  readonly canDelete: boolean;
}

/**
 * Builds the rows.
 *
 * @param versions - The versions, newest first.
 * @param locale - App language.
 * @returns One row for each, in the same order.
 */
export function toVersionRows(
  versions: readonly PatternDocumentVersion[],
  locale: DateLocale,
): readonly VersionRow[] {
  return versions.map(({ id, versionNo, kind, createdAt }) => {
    const date = new Date(createdAt);
    return {
      id,
      versionNo,
      kind,
      day: formatCairoDate(date, locale),
      time: formatCairoTime(date, locale),
      canDelete: kind !== "start",
    };
  });
}
