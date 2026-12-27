/** The kanban board: one column per stage, each with its count and its cards. */
import { ORDER_STAGES, type Order } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { STAGE_STYLES } from "@/entities/order";
import { groupByStage } from "../model/order-view";
import { OrderCard } from "./OrderCard";

/** Props for {@link OrdersBoard}. */
interface OrdersBoardProps {
  /** All orders to show. */
  readonly orders: readonly Order[];
  /** Today as `YYYY-MM-DD`. */
  readonly today: string;
}

/**
 * Renders the six columns side by side; on a narrow screen they scroll sideways.
 *
 * @param props - Orders and today.
 * @returns The board.
 */
export function OrdersBoard({ orders, today }: Readonly<OrdersBoardProps>): ReactElement {
  const t = useTranslations("orders.stages");
  const groups = groupByStage(orders);
  return (
    <div className="flex gap-4 overflow-x-auto pb-2">
      {ORDER_STAGES.map((stage) => (
        <section
          key={stage}
          aria-label={t(stage)}
          className="flex w-64 shrink-0 flex-col gap-3 rounded-lg bg-surface-hover p-3"
        >
          <h2 className="flex items-center justify-between text-sm font-bold text-text">
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className={`size-2.5 rounded-full ${STAGE_STYLES[stage].dot}`} />
              {t(stage)}
            </span>
            <span className="rounded-full bg-surface px-2 text-xs text-muted">{groups[stage].length}</span>
          </h2>
          <ul className="flex flex-col gap-3">
            {groups[stage].map((order, index) => (
              <OrderCard key={order.id} order={order} today={today} index={index} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
