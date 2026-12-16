/** The list view of the orders: a table with number, piece, client, stage, due date and what remains. */
import type { Order } from "@tafsila/schemas";
import { Table, type TableColumn } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, type ReactElement } from "react";
import { Link } from "@/shared/i18n";
import { balanceOf, formatDueDate, STAGE_STYLES } from "../model/order-view";
import { useMoney } from "../model/use-money";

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
        cell: (o) => (
          <Link href={`/orders/${o.id}`} className="font-semibold text-primary underline">
            {t("card.number", { number: o.number })}
          </Link>
        ),
      },
      { id: "piece", header: t("list.piece"), cell: (o) => <span className="font-semibold">{o.title}</span> },
      { id: "client", header: t("list.client"), cell: (o) => o.clientName },
      {
        id: "stage",
        header: t("list.stage"),
        cell: (o) => (
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STAGE_STYLES[o.stage].pill}`}>
            {tStages(o.stage)}
          </span>
        ),
      },
      {
        id: "due",
        header: t("list.due"),
        cell: (o) => (o.dueDate === null ? t("card.noDue") : formatDueDate(o.dueDate, locale)),
      },
      { id: "remaining", header: t("list.remaining"), numeric: true, cell: (o) => money(balanceOf(o)) },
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
  const columns = useColumns();
  if (orders.length === 0) return <p className="text-sm text-muted">{t("none")}</p>;
  return <Table columns={columns} rows={orders} getRowKey={(o) => o.id} caption={t("caption")} />;
}
