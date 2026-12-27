/** The clients as a table with phone, last order, orders count, last measured and balance (cards under 640 px). */
import { Table, type TableColumn } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { STAGE_STYLES, useMoney } from "@/entities/order";
import { Link } from "@/shared/i18n";
import type { ClientRowView } from "../model/client-view";
import { BalancePill, LastMeasuredText } from "./ClientCells";

/** Props for {@link ClientsTable}. */
interface ClientsTableProps {
  /** Rows to show. */
  readonly rows: readonly ClientRowView[];
}

/**
 * Avatar, name (a link to her profile) and area.
 *
 * @param props - The row.
 * @returns The cell.
 */
function NameCell({ row }: Readonly<{ row: ClientRowView }>): ReactElement {
  return (
    <Link
      href={`/clients/${row.id}`}
      className="flex min-h-11 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-focus"
    >
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-base font-semibold text-primary"
      >
        {row.initial}
      </span>
      <span className="flex min-w-0 flex-col">
        <strong className="truncate text-base font-semibold text-text">{row.name}</strong>
        {row.area ? <span className="truncate text-sm text-muted">{row.area}</span> : null}
      </span>
    </Link>
  );
}

/**
 * The newest order: a dot in its stage colour and the piece title.
 *
 * @param props - The row.
 * @returns The cell, or a dash when she has no orders.
 */
function LastOrderCell({ row }: Readonly<{ row: ClientRowView }>): ReactElement {
  const tStages = useTranslations("orders.stages");
  if (row.lastOrder === null) return <span className="text-muted">—</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <span
        role="img"
        aria-label={tStages(row.lastOrder.stage)}
        className={`size-2.5 shrink-0 rounded-full ${STAGE_STYLES[row.lastOrder.stage].dot}`}
      />
      <span className="truncate">{row.lastOrder.title}</span>
    </span>
  );
}

/**
 * Builds the table columns.
 *
 * @returns The columns.
 */
function useColumns(): TableColumn<ClientRowView>[] {
  const t = useTranslations("clients.table");
  return [
    { id: "client", header: t("client"), cell: (row) => <NameCell row={row} /> },
    {
      id: "phone",
      header: t("phone"),
      cell: (row) => (row.phone ? <bdi dir="ltr">{row.phone}</bdi> : <span className="text-muted">—</span>),
    },
    { id: "lastOrder", header: t("lastOrder"), cell: (row) => <LastOrderCell row={row} /> },
    { id: "orders", header: t("orders"), cell: (row) => row.ordersCount },
    {
      id: "measured",
      header: t("lastMeasured"),
      cell: (row) => <LastMeasuredText measured={row.lastMeasured} />,
    },
    {
      id: "remaining",
      header: t("remaining"),
      cell: (row) => <BalancePill balance={row.balancePiastres} overdue={row.overdue} />,
    },
  ];
}

/**
 * One client as a card, for narrow screens.
 *
 * @param props - The row.
 * @returns A list item.
 */
function ClientCard({ row }: Readonly<{ row: ClientRowView }>): ReactElement {
  const t = useTranslations("clients.table");
  const money = useMoney();
  return (
    <li className="flex flex-col gap-2 p-4">
      <NameCell row={row} />
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted">{t("phone")}</dt>
        <dd>{row.phone ? <bdi dir="ltr">{row.phone}</bdi> : "—"}</dd>
        <dt className="text-muted">{t("lastOrder")}</dt>
        <dd>
          <LastOrderCell row={row} />
        </dd>
        <dt className="text-muted">{t("orders")}</dt>
        <dd>{row.ordersCount}</dd>
        <dt className="text-muted">{t("lastMeasured")}</dt>
        <dd>
          <LastMeasuredText measured={row.lastMeasured} />
        </dd>
        <dt className="text-muted">{t("remaining")}</dt>
        <dd>
          <BalancePill balance={row.balancePiastres} overdue={row.overdue} format={money} />
        </dd>
      </dl>
    </li>
  );
}

/**
 * Renders the table on wide screens and a list of cards on narrow ones.
 *
 * @param props - The rows.
 * @returns The list.
 */
export function ClientsTable({ rows }: Readonly<ClientsTableProps>): ReactElement {
  const t = useTranslations("clients.table");
  const columns = useColumns();
  return (
    <>
      <div className="hidden w-full sm:block">
        <Table columns={columns} rows={rows} getRowKey={(row) => row.id} caption={t("caption")} />
      </div>
      <ul className="w-full divide-y divide-line overflow-hidden rounded-lg border border-transparent shadow-card bg-surface sm:hidden">
        {rows.map((row) => (
          <ClientCard key={row.id} row={row} />
        ))}
      </ul>
    </>
  );
}
