/** The card of previous reports: kind and client, how it was sent, the number, with a link to open each one on its print page. */
import type { ReportListItem } from "@tafsila/schemas";
import { Card, Table, type TableColumn } from "@tafsila/ui";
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
 * Builds the columns: the report (kind and client, a link to its print page), its number and how it was sent.
 *
 * @returns The columns.
 */
function useColumns(): TableColumn<ReportListItem>[] {
  const t = useTranslations("reports.previous");
  const tKind = useTranslations("reports.kinds");
  const locale = useLocale() as DateLocale;
  return [
    {
      id: "report",
      header: t("columns.report"),
      rowHeader: true,
      card: "title",
      cell: (item) => (
        <Link href={`/reports/${item.id}/print`} className="rounded-md font-semibold hover:text-primary">
          {tKind(`${item.kind}.title`)}
          {item.client ? ` · ${item.client.name}` : ""}
        </Link>
      ),
    },
    { id: "number", header: t("columns.number"), cell: (item) => <bdi dir="ltr">{item.number}</bdi> },
    {
      id: "sent",
      header: t("columns.sent"),
      cell: (item) => {
        const date = formatCairoDayYear(item.createdAt.slice(0, DAY_LENGTH), locale);
        return item.sentVia ? t(`sent.${item.sentVia}`, { date }) : date;
      },
    },
  ];
}

/**
 * Renders the list, or a short note when nothing was issued yet.
 *
 * @param props - The issued reports.
 * @returns The card.
 */
export function PreviousReports({ items }: Readonly<PreviousReportsProps>): ReactElement {
  const t = useTranslations("reports.previous");
  const columns = useColumns();
  return (
    <Card title={t("title")} data-testid="previous-reports">
      {items.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <Table
          columns={columns}
          rows={items}
          getRowKey={(item) => item.id}
          caption={t("caption")}
          look="plain"
          narrow="cards"
        />
      )}
    </Card>
  );
}
