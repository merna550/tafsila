"use client";
/** "Late payments": the biggest late balances, each with the days late and a WhatsApp reminder. */
import type { HomeLateRow } from "@tafsila/schemas";
import { Card, Table, type TableColumn } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { LatePaymentReminder, useOrder } from "@/features/orders";
import { Link } from "@/shared/i18n";

/** Props for {@link LateRow}. */
interface LateRowProps {
  /** The late payment. */
  readonly row: HomeLateRow;
}

/**
 * The reminder button of a row: the order is loaded first (the dialog writes about it), so the button shows once it is there.
 *
 * @param props - The row.
 * @param props.row - The late payment.
 * @returns The button, or nothing while the order loads.
 */
function Reminder({ row }: LateRowProps): ReactElement | null {
  const order = useOrder(row.orderId);
  return order.data ? <LatePaymentReminder order={order.data} /> : null;
}

/**
 * Builds the columns: client (link to the order), the piece, what is left, the days late and the reminder.
 *
 * @returns The columns.
 */
function useColumns(): TableColumn<HomeLateRow>[] {
  const t = useTranslations("workshopHome.late");
  const money = useMoney();
  return [
    {
      id: "client",
      header: t("columns.client"),
      rowHeader: true,
      card: "title",
      cell: (row) => (
        <Link href={`/orders/${row.orderId}`} className="font-semibold">
          {row.clientName}
        </Link>
      ),
    },
    { id: "piece", header: t("columns.piece"), cell: (row) => row.orderTitle },
    {
      id: "remaining",
      header: t("columns.remaining"),
      numeric: true,
      cell: (row) => <strong>{money(row.remainingPiastres)}</strong>,
    },
    {
      id: "late",
      header: t("columns.late"),
      card: "badge",
      cell: (row) => (
        <span className="rounded-full bg-order-fitting-soft px-2.5 py-0.5 text-xs font-medium text-order-fitting-ink">
          {row.daysLate === 0 ? t("unpaid") : t("days", { count: row.daysLate })}
        </span>
      ),
    },
    {
      id: "reminder",
      header: <span className="sr-only">{t("columns.reminder")}</span>,
      card: "actions",
      cell: (row) => <Reminder row={row} />,
    },
  ];
}

/** Props for {@link LateRows}. */
interface LateRowsProps {
  /** The late payments, biggest first. */
  readonly rows: readonly HomeLateRow[];
}

/**
 * Renders the card, or a calm message when nothing is late.
 *
 * @param props - The late payments.
 * @returns The card.
 */
export function LateRows({ rows }: Readonly<LateRowsProps>): ReactElement {
  const t = useTranslations("workshopHome.late");
  const columns = useColumns();
  return (
    <Card
      data-testid="home-late"
      title={
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          {t("title")}
          <Link href="/payments" className="text-sm font-medium text-primary underline">
            {t("allPayments")}
          </Link>
        </span>
      }
    >
      {rows.length === 0 ? (
        <p className="m-0 text-muted">{t("empty")}</p>
      ) : (
        <Table
          columns={columns}
          rows={rows}
          getRowKey={(row) => row.orderId}
          caption={t("caption")}
          look="plain"
          narrow="cards"
          rowProps={() => ({ "data-testid": "late-row" })}
        />
      )}
    </Card>
  );
}
