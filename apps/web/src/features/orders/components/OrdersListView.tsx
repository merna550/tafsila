/** The list view of the orders: a sortable table (cards on a narrow container) with number, piece, client, stage, due date and what remains. */
import type { Order } from "@tafsila/schemas";
import { Table, useTableSort, type TableColumn } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, type ReactElement } from "react";
import { useTableDensity } from "@/shared/data-table";
import { Link } from "@/shared/i18n";
import { STAGE_STYLES, useMoney } from "@/entities/order";
import { balanceOf, formatDueDate } from "../model/order-view";

/** Props for {@link OrdersListView}. */
interface OrdersListViewProps {
  /** Orders to list (already filtered). */
  readonly orders: readonly Order[];
}

/**
 * Builds the table columns.
 *
 * @returns The columns.
 */
function useColumns(): TableColumn<Order>[] {
  const t = useTranslations("orders");
  const tStages = useTranslations("orders.stages");
  const locale = useLocale();
  const money = useMoney();
  return useMemo(
    () => [
      {
        id: "number",
        header: t("list.number"),
        sortValue: (o) => o.number,
        cell: (o) => t("card.number", { number: o.number }),
      },
      {
        id: "piece",
        header: t("list.piece"),
        rowHeader: true,
        card: "title",
        cell: (o) => (
          <Link href={`/orders/${o.id}`} className="font-semibold text-primary underline">
            {o.title}
          </Link>
        ),
      },
      { id: "client", header: t("list.client"), sortValue: (o) => o.clientName, cell: (o) => o.clientName },
      {
        id: "stage",
        header: t("list.stage"),
        card: "badge",
        cell: (o) => (
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STAGE_STYLES[o.stage].pill}`}>
            {tStages(o.stage)}
          </span>
        ),
      },
      {
        id: "due",
        header: t("list.due"),
        sortValue: (o) => o.dueDate,
        cell: (o) => (o.dueDate === null ? t("card.noDue") : formatDueDate(o.dueDate, locale)),
      },
      {
        id: "remaining",
        header: t("list.remaining"),
        numeric: true,
        sortValue: balanceOf,
        cell: (o) => money(balanceOf(o)),
      },
    ],
    [t, tStages, locale, money],
  );
}

/**
 * Renders the orders as a table.
 *
 * @param props - The orders.
 * @returns The table, or a short note when nothing matches.
 */
export function OrdersListView({ orders }: Readonly<OrdersListViewProps>): ReactElement {
  const t = useTranslations("orders.list");
  const locale = useLocale();
  const columns = useColumns();
  const { sort, sortedRows } = useTableSort(columns, orders, locale);
  const [density] = useTableDensity();
  if (orders.length === 0) return <p className="text-sm text-muted">{t("none")}</p>;
  return (
    <Table
      columns={columns}
      rows={sortedRows}
      getRowKey={(o) => o.id}
      caption={t("caption")}
      narrow="cards"
      density={density}
      sort={sort}
    />
  );
}
