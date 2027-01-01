/** The clients as the shared table: name with phone and area, last order, orders count, last measured and balance (cards on a narrow container). */
import { Avatar, Table, type TableColumn } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { STAGE_STYLES } from "@/entities/order";
import { useTableDensity } from "@/shared/data-table";
import { Link } from "@/shared/i18n";
import type { ClientRowView } from "../model/client-view";
import { BalancePill, LastMeasuredText } from "./ClientCells";

/** Props for {@link ClientsTable}. */
interface ClientsTableProps {
  /** Rows to show. */
  readonly rows: readonly ClientRowView[];
  /** Search and filters, inside the card above the header band. */
  readonly toolbar?: ReactNode;
  /** Shown in the card instead of the rows when none match. */
  readonly empty?: ReactNode;
  /** Pager under the table. */
  readonly footer: ReactNode;
}

/**
 * Avatar, name (a link to her profile) and the phone and area under it (hidden in compact rows on a wide table).
 *
 * @param props - The row.
 * @returns The cell.
 */
function NameCell({ row }: Readonly<{ row: ClientRowView }>): ReactElement {
  const subLine = [row.phone, row.area].filter((part) => part !== null && part !== "");
  return (
    <Link
      href={`/clients/${row.id}`}
      className="flex min-h-11 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-focus"
    >
      <Avatar
        alt=""
        initials={row.initial}
        className="size-10 bg-primary-soft text-primary table-compact:size-8"
      />
      <span className="flex min-w-0 flex-col">
        <strong className="truncate text-base font-semibold text-text">{row.name}</strong>
        {subLine.length > 0 ? (
          <span className="truncate text-sm font-normal text-muted table-compact:@xl:hidden">
            {row.phone ? <bdi dir="ltr">{row.phone}</bdi> : null}
            {row.phone && row.area ? " · " : null}
            {row.area}
          </span>
        ) : null}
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
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{row.lastOrder.title}</span>
        <span className="text-xs text-muted">{tStages(row.lastOrder.stage)}</span>
      </span>
    </span>
  );
}

/**
 * Builds the table columns: the client with her phone and area, last order, orders, last measured and the balance.
 *
 * @returns The columns.
 */
function useColumns(): TableColumn<ClientRowView>[] {
  const t = useTranslations("clients.table");
  return [
    {
      id: "client",
      header: t("client"),
      rowHeader: true,
      card: "title",
      cell: (row) => <NameCell row={row} />,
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
      card: "badge",
      cell: (row) => <BalancePill balance={row.balancePiastres} overdue={row.overdue} />,
    },
  ];
}

/**
 * The clients as the shared table; each row becomes a card on a narrow container.
 *
 * @param props - The rows, the toolbar and the pager.
 * @returns The table.
 */
export function ClientsTable({ rows, toolbar, empty, footer }: Readonly<ClientsTableProps>): ReactElement {
  const t = useTranslations("clients.table");
  const columns = useColumns();
  const [density] = useTableDensity();
  return (
    <Table
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.id}
      caption={t("caption")}
      narrow="cards"
      density={density}
      toolbar={toolbar}
      empty={empty}
      footer={footer}
    />
  );
}
