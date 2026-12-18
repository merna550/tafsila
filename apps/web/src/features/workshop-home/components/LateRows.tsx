"use client";
/** "Late payments": the biggest late balances, each with the days late and a WhatsApp reminder. */
import type { WorkshopHome } from "@tafsila/schemas";
import { Card } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { LatePaymentReminder, useOrder } from "@/features/orders";
import { Link } from "@/shared/i18n";

/** Props for {@link LateRow}. */
interface LateRowProps {
  /** The late payment. */
  readonly row: WorkshopHome["lateTop"][number];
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
 * One row: client, the piece, what is left, the days late and the reminder.
 *
 * @param props - The row.
 * @returns The list item.
 */
function LateRow({ row }: Readonly<LateRowProps>): ReactElement {
  const t = useTranslations("workshopHome.late");
  const money = useMoney();
  return (
    <li data-testid="late-row" className="grid grid-cols-2 items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-5">
      <Link href={`/orders/${row.orderId}`} className="font-semibold">
        {row.clientName}
      </Link>
      <span className="order-last col-span-2 truncate text-sm text-muted sm:order-none sm:col-span-1 sm:text-base">
        {row.orderTitle}
      </span>
      <strong>{money(row.remainingPiastres)}</strong>
      <span className="rounded-full bg-order-fitting-soft px-2.5 py-0.5 text-xs font-medium text-order-fitting-ink">
        {row.daysLate === 0 ? t("unpaid") : t("days", { count: row.daysLate })}
      </span>
      <span className="col-span-2 sm:col-span-1">
        <Reminder row={row} />
      </span>
    </li>
  );
}

/** Props for {@link LateRows}. */
interface LateRowsProps {
  /** The late payments, biggest first. */
  readonly rows: WorkshopHome["lateTop"];
}

/**
 * Renders the card, or a calm message when nothing is late.
 *
 * @param props - The late payments.
 * @returns The card.
 */
export function LateRows({ rows }: Readonly<LateRowsProps>): ReactElement {
  const t = useTranslations("workshopHome.late");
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
        <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
          {rows.map((row) => (
            <LateRow key={row.orderId} row={row} />
          ))}
        </ul>
      )}
    </Card>
  );
}
