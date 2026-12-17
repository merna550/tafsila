/** What each client still owes: remaining, open orders, days late and the WhatsApp reminder. */
import type { TableColumn } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { Link } from "@/shared/i18n";
import { ResponsiveTable } from "./ResponsiveTable";
import { OutstandingReminder, type OutstandingRow } from "./OutstandingReminder";

/** Props for {@link OutstandingTable}. */
interface OutstandingTableProps {
  /** The clients that owe, biggest balance first. */
  readonly items: readonly OutstandingRow[];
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
      cell: (row) => <OutstandingReminder row={row} />,
    },
  ];
}

/**
 * Renders the balances table.
 *
 * @param props - The rows.
 * @returns The table.
 */
export function OutstandingTable({ items }: Readonly<OutstandingTableProps>): ReactElement {
  const t = useTranslations("payments.outstanding");
  return (
    <ResponsiveTable
      caption={t("caption")}
      columns={useColumns()}
      rows={items}
      getRowKey={(row) => row.client.id}
    />
  );
}
