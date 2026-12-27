/** One order card on the board: a stage-coloured top edge, title, client, due date and the money state (late, balance or paid). */
import type { Order } from "@tafsila/schemas";
import { revealStyle } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";
import { ApprovalPill, STAGE_STYLES, useMoney } from "@/entities/order";
import { balanceOf, formatDueDate, isLate } from "../model/order-view";

/** Props for {@link OrderCard}. */
interface OrderCardProps {
  /** The order. */
  readonly order: Order;
  /** Today as `YYYY-MM-DD`, to decide "late". */
  readonly today: string;
  /** Position on the board; staggers the entrance (capped at 8). */
  readonly index?: number;
}

/** Shared pill look. */
const PILL = "rounded-full px-2 py-0.5 text-xs font-semibold";

/**
 * Renders the money pill of a card.
 *
 * @param props - Order and today.
 * @returns The pill.
 */
function MoneyPill({ order, today }: Readonly<OrderCardProps>): ReactElement {
  const t = useTranslations("orders.card");
  const money = useMoney();
  const balance = balanceOf(order);
  if (isLate(order, today)) {
    return (
      <span className={`${PILL} bg-late-soft text-late-ink`}>{t("late", { amount: money(balance) })}</span>
    );
  }
  if (balance === 0) {
    return <span className={`${PILL} bg-order-delivered-soft text-order-delivered-ink`}>{t("paid")}</span>;
  }
  return (
    <span className={`${PILL} bg-order-waiting-soft text-order-waiting-ink`}>
      {t("balance", { amount: money(balance) })}
    </span>
  );
}

/**
 * Renders an order as a link card.
 *
 * @param props - Order and today.
 * @returns A list item.
 */
export function OrderCard({ order, today, index = 0 }: Readonly<OrderCardProps>): ReactElement {
  const t = useTranslations("orders.card");
  const locale = useLocale();
  const style = STAGE_STYLES[order.stage];
  return (
    <li className="animate-rise" style={revealStyle(index)}>
      <Link
        href={`/orders/${order.id}`}
        className={`lift press flex flex-col gap-2 rounded-md border border-transparent border-t-4 bg-surface p-3 shadow-card hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus ${style.edge}`}
      >
        <span className="flex items-baseline justify-between gap-2">
          <strong className="text-base font-semibold text-text">{order.title}</strong>
          <span className="text-xs text-muted">{t("number", { number: order.number })}</span>
        </span>
        <span className="flex items-center gap-2 text-sm text-muted">
          <span
            aria-hidden="true"
            className="flex size-6 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary"
          >
            {order.clientName.slice(0, 1)}
          </span>
          {order.clientName}
        </span>
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted">
            {order.dueDate === null ? t("noDue") : t("due", { date: formatDueDate(order.dueDate, locale) })}
          </span>
          <MoneyPill order={order} today={today} />
        </span>
        {order.approvalStatus ? (
          <span className="flex">
            <ApprovalPill status={order.approvalStatus} />
          </span>
        ) : null}
      </Link>
    </li>
  );
}
