/** The card of previous reports: kind and client, how it was sent, the number, with a link to open each one on its print page. */
import type { ReportListItem } from "@tafsila/schemas";
import { Card } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { formatCairoDayYear, type DateLocale } from "@/shared/format";
import { Link } from "@/shared/i18n";

/** Length of a `YYYY-MM-DD` day. */
const DAY_LENGTH = 10;

/** Props for {@link PreviousReports}. */
interface PreviousReportsProps {
  /** The issued reports, newest first. */
  readonly items: readonly ReportListItem[];
}

/**
 * Renders the list, or a short note when nothing was issued yet.
 *
 * @param props - The issued reports.
 * @returns The card.
 */
export function PreviousReports({ items }: Readonly<PreviousReportsProps>): ReactElement {
  const t = useTranslations("reports.previous");
  const tKind = useTranslations("reports.kinds");
  const locale = useLocale() as DateLocale;
  return (
    <Card title={t("title")} data-testid="previous-reports">
      {items.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {items.map((item) => (
            <li key={item.id} className="py-3 first:pt-0 last:pb-0">
              <Link
                href={`/reports/${item.id}/print`}
                className="flex flex-col gap-0.5 rounded-md hover:text-primary"
              >
                <strong className="text-base text-text">
                  {tKind(`${item.kind}.title`)}
                  {item.client ? ` · ${item.client.name}` : ""}
                </strong>
                <span className="text-sm text-muted">
                  <bdi dir="ltr">{item.number}</bdi>
                  {" · "}
                  {item.sentVia ? t(`sent.${item.sentVia}`, { date: formatCairoDayYear(item.createdAt.slice(0, DAY_LENGTH), locale) }) : formatCairoDayYear(item.createdAt.slice(0, DAY_LENGTH), locale)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
