/** The money card of an order: price, paid, a progress bar, what remains and the "record payment" button. */
import type { Order } from "@tafsila/schemas";
import { Button, Card } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "../model/use-money";
import { balanceOf } from "../model/order-view";

/** Props for {@link OrderAccountCard}. */
interface OrderAccountCardProps {
  /** The order. */
  readonly order: Order;
  /** Opens the payment dialog. */
  readonly onRecordPayment: () => void;
}

/**
 * Renders the account of an order.
 *
 * @param props - The order and the button handler.
 * @returns The card.
 */
export function OrderAccountCard({ order, onRecordPayment }: Readonly<OrderAccountCardProps>): ReactElement {
  const t = useTranslations("orders.account");
  const money = useMoney();
  const balance = balanceOf(order);
  const percent =
    order.pricePiastres === 0 ? 0 : Math.round((order.paidPiastres / order.pricePiastres) * 100);
  return (
    <Card title={t("title")}>
      <dl className="flex flex-col gap-3 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-muted">{t("price")}</dt>
          <dd className="font-bold text-text">{money(order.pricePiastres)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted">{t("paid")}</dt>
          <dd className="font-bold text-success">{money(order.paidPiastres)}</dd>
        </div>
        <div
          role="progressbar"
          aria-label={t("progress")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-2 overflow-hidden rounded-full bg-line"
        >
          <div className="h-full bg-order-delivered" style={{ width: `${String(percent)}%` }} />
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted">{t("balance")}</dt>
          <dd className="rounded-full bg-order-waiting-soft px-2 py-0.5 font-bold text-order-waiting-ink">
            {money(balance)}
          </dd>
        </div>
      </dl>
      <Button variant="secondary" onClick={onRecordPayment} disabled={balance === 0}>
        {t("record")}
      </Button>
    </Card>
  );
}
