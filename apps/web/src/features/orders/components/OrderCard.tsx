/** One order card on the board: tile, title and client, then the number with the due date, and what is left to pay. */
import type { Order } from "@tafsila/schemas";
import { revealStyle } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";
import { ApprovalPill, useMoney } from "@/entities/order";
import { balanceOf, formatDueDate, isLate } from "../model/order-view";
import { OrderGarmentTile } from "./OrderGarmentTile";

/** Props for {@link OrderCard}. */
interface OrderCardProps {
  /** The order. */
  readonly order: Order;
  /** Today as `YYYY-MM-DD`, to decide "late" and "today". */
  readonly today: string;
  /** Position on the board; staggers the entrance (capped at 8). */
  readonly index?: number;
}

/**
 * Renders the due date of a card: "today" and late dates stand out.
 *
 * @param props - Order and today.
 * @returns The text.
 */
function DueText({ order, today }: Readonly<Omit<OrderCardProps, "index">>): ReactElement {
  const t = useTranslations("orders.card");
  const locale = useLocale();
  if (order.dueDate === null) return <span className="text-muted">{t("noDue")}</span>;
  const late = isLate(order, today);
  let tone = "text-muted";
  if (late) tone = "text-late-ink";
  else if (order.dueDate === today) tone = "text-order-waiting-ink";
  return (
    <span className={`font-semibold ${tone}`}>
      {order.dueDate === today ? t("today") : formatDueDate(order.dueDate, locale)}
      {late ? ` · ${t("lateShort")}` : ""}
    </span>
  );
}

/**
 * Renders an order as a link card.
 *
 * @param props - Order, today and position.
 * @returns A list item.
 */
export function OrderCard({ order, today, index = 0 }: Readonly<OrderCardProps>): ReactElement {
  const t = useTranslations("orders.card");
  const money = useMoney();
  const balance = balanceOf(order);
  return (
    <li className="animate-rise" style={revealStyle(index)}>
      <Link
        href={`/orders/${order.id}`}
        className="lift press flex flex-col gap-2 rounded-md border border-transparent bg-surface p-3 shadow-card hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
      >
        <span className="flex items-start justify-between gap-2">
          <span className="flex min-w-0 flex-col">
            <strong className="text-sm font-semibold text-text">{order.title}</strong>
            <span className="text-xs text-muted">{order.clientName}</span>
          </span>
          <OrderGarmentTile stage={order.stage} />
        </span>
        <span className="flex items-center justify-between gap-2 border-t border-dashed border-line pt-2 text-xs">
          <span className="text-muted">{t("number", { number: order.number })}</span>
          <DueText order={order} today={today} />
        </span>
        <span className="flex items-center justify-between gap-2 text-xs">
          <span className="text-muted">{balance === 0 ? t("paid") : t("remaining")}</span>
          <strong className="text-text">{money(balance === 0 ? order.pricePiastres : balance)}</strong>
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
