/** What each client still owes: remaining, open orders, days late and the WhatsApp reminder. */
import { Table, useTableSort, type TableColumn } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { useMoney } from "@/entities/order";
import { useTableDensity } from "@/shared/data-table";
import { Link } from "@/shared/i18n";
import { OutstandingReminder, type OutstandingRow } from "./OutstandingReminder";

/** Props for {@link OutstandingTable}. */
interface OutstandingTableProps {
  /** The clients that owe, biggest balance first. */
  readonly items: readonly OutstandingRow[];
  /** Search and filters, inside the card above the header band. */
  readonly toolbar?: ReactNode;
  /** Shown in the card instead of the rows when none match. */
  readonly empty?: ReactNode;
}

/**
 * Builds the columns.
 *
 * @returns The columns.
 */
function useColumns(): TableColumn<OutstandingRow>[] {
  const t = useTranslations("payments.outstanding");
  const money = useMoney();
  return [
    {
      id: "client",
      header: t("client"),
      rowHeader: true,
      card: "title",
      sortValue: (row) => row.client.name,
      cell: (row) => (
        <Link href={`/clients/${row.client.id}`} className="font-bold text-text underline">
          {row.client.name}
        </Link>
      ),
    },
    {
      id: "remaining",
      header: t("remaining"),
      numeric: true,
      card: "badge",
      sortValue: (row) => row.remainingPiastres,
      cell: (row) => (
        <strong
          className={row.daysLate > 0 ? "whitespace-nowrap text-late-ink" : "whitespace-nowrap text-text"}
        >
          {money(row.remainingPiastres)}
        </strong>
      ),
    },
    { id: "orders", header: t("orders"), numeric: true, cell: (row) => row.openOrders },
    {
      id: "late",
      header: t("late"),
      sortValue: (row) => row.daysLate,
      cell: (row) =>
        row.daysLate > 0 ? (
          <span className="font-semibold text-late-ink">{t("daysLate", { count: row.daysLate })}</span>
        ) : (
          <span className="text-muted">{t("onTime")}</span>
        ),
    },
    {
      id: "actions",
      header: <span className="sr-only">{t("remind")}</span>,
      card: "actions",
      cell: (row) => <OutstandingReminder row={row} />,
    },
  ];
}

/**
 * Renders the balances as a sortable table (cards on a narrow container).
 *
 * @param props - The rows.
 * @returns The table.
 */
export function OutstandingTable({ items, toolbar, empty }: Readonly<OutstandingTableProps>): ReactElement {
  const t = useTranslations("payments.outstanding");
  const locale = useLocale();
  const columns = useColumns();
  const { sort, sortedRows } = useTableSort(columns, items, locale);
  const [density] = useTableDensity();
  return (
    <Table
      caption={t("caption")}
      columns={columns}
      rows={sortedRows}
      getRowKey={(row) => row.client.id}
      narrow="cards"
      density={density}
      sort={sort}
      toolbar={toolbar}
      empty={empty}
    />
  );
}
