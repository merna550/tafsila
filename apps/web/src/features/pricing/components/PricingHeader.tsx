/** The header of the pricing screen: the title, and under it the piece and its order number. */
import type { Order } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link PricingHeader}. */
export interface PricingHeaderProps {
  /** The order. */
  readonly order: Order;
}

/**
 * Renders the header.
 *
 * @param props - The order.
 * @returns The header.
 */
export function PricingHeader({ order }: Readonly<PricingHeaderProps>): ReactElement {
  const t = useTranslations("pricing");
  const tOrders = useTranslations("orders");
  return (
    <header className="flex flex-col gap-1">
      <h1 className="m-0 text-2xl font-bold text-text">{t("heading")}</h1>
      <p className="m-0 text-sm text-muted">
        {order.title} · {tOrders("card.number", { number: order.number })}
      </p>
    </header>
  );
}
