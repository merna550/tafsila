/** The "what changes" list of the change-request dialog: the logged differences, before the request is confirmed. */
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { formatCairoDate, type DateLocale } from "@/shared/format";
import type { ChangeSummary } from "../model/change-request";

/**
 * Formats a delivery day.
 *
 * @param iso - `YYYY-MM-DD`.
 * @param locale - Page language.
 * @returns The day and month.
 */
function dayText(iso: string, locale: DateLocale): string {
  return formatCairoDate(new Date(`${iso}T12:00:00Z`), locale);
}

/**
 * The list; with nothing changed it says to change at least one field.
 *
 * @param props - What changed.
 * @param props.summary - The differences.
 * @returns The list.
 */
export function ChangeSummaryList({ summary }: Readonly<{ summary: ChangeSummary }>): ReactElement {
  const t = useTranslations("orderApproval.change");
  const money = useMoney();
  const locale = useLocale() as DateLocale;
  const lines = [
    summary.price ? t("diffPrice", { from: money(summary.price.from), to: money(summary.price.to) }) : null,
    summary.due
      ? t("diffDue", {
          from: summary.due.from ? dayText(summary.due.from, locale) : "-",
          to: dayText(summary.due.to, locale),
        })
      : null,
    summary.fabric ? t("diffFabric", { to: summary.fabric }) : null,
    summary.lining ? t("diffLining", { to: summary.lining }) : null,
    summary.version ? t("diffVersion") : null,
  ].filter((line): line is string => line !== null);
  return (
    <section aria-label={t("diffTitle")} className="rounded-md border border-border bg-background p-3">
      <strong className="block text-sm font-semibold text-text">{t("diffTitle")}</strong>
      {lines.length === 0 ? (
        <p className="m-0 mt-1 text-sm text-muted">{t("diffNone")}</p>
      ) : (
        <ul className="m-0 mt-1 list-none p-0 text-sm text-text">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
