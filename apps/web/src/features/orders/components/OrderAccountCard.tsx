/** The money card of an order: price, paid, what remains (large), the "record payment" button and the payments list. */
import type { Order } from "@tafsila/schemas";
import { Button, Card } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { useMoney } from "@/entities/order";
import { balanceOf } from "../model/order-view";

/** Props for {@link OrderAccountCard}. */
interface OrderAccountCardProps {
  /** The order. */
  readonly order: Order;
  /** Opens the payment dialog. */
  readonly onRecordPayment: () => void;
  /** A link beside the title (the pricing screen), or nothing. */
  readonly titleAction?: ReactNode;
  /** The payments list shown at the bottom of the card, wired to its data by the screen. */
  readonly history?: ReactNode;
}

/**
 * Renders the account of an order.
 *
 * @param props - The order, the button handler and the slots.
 * @returns The card.
 */
export function OrderAccountCard({
  order,
  onRecordPayment,
  titleAction,
  history,
}: Readonly<OrderAccountCardProps>): ReactElement {
  const t = useTranslations("orders.account");
  const money = useMoney();
  const balance = balanceOf(order);
  return (
    <Card
      title={
        <span className="flex items-center justify-between gap-2">
          {t("title")}
          {titleAction}
        </span>
      }
    >
      <dl className="flex flex-col gap-3 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-muted">{t("price")}</dt>
          <dd className="font-bold text-text">{money(order.pricePiastres)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted">{t("paid")}</dt>
          <dd className="font-bold text-success">{money(order.paidPiastres)}</dd>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-dashed border-line pt-3">
          <dt className="text-muted">{t("balance")}</dt>
          <dd className="text-2xl font-bold text-text">{money(balance)}</dd>
        </div>
      </dl>
      <Button className="w-full" onClick={onRecordPayment} disabled={balance === 0}>
        {t("record")}
      </Button>
      {history}
    </Card>
  );
}
