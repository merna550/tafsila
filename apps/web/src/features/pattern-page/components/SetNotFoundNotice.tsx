"use client";
/** The notice shown when the measurement set named in the URL was not found for the client (issue #506). */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/**
 * Renders the notice while `show` is true.
 *
 * @param props - Component props.
 * @param props.show - Whether the requested set was not found.
 * @returns The notice, or null.
 */
export function SetNotFoundNotice({ show }: Readonly<{ show: boolean }>): ReactElement | null {
  const t = useTranslations("patternPage.request");
  if (!show) return null;
  return (
    <p role="status" className="rounded-lg border border-warning bg-surface p-3 text-base text-text">
      {t("setNotFound")}
    </p>
  );
}
