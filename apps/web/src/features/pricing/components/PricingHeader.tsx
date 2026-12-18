/** The header of the pricing screen: path, the title with the piece and client, and the two buttons. */
import type { Order } from "@tafsila/schemas";
import { Breadcrumb, Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/** Props for {@link PricingHeader}. */
export interface PricingHeaderProps {
  /** The order. */
  readonly order: Order;
  /** True while saving or when a line is invalid (the buttons stop). */
  readonly disabled: boolean;
  /** Opens the save-as-template dialog. */
  readonly onTemplate: () => void;
  /** Sets the price on the order. */
  readonly onSetPrice: () => void;
}

/**
 * Renders the header.
 *
 * @param props - The order and the handlers.
 * @returns The header.
 */
export function PricingHeader({
  order,
  disabled,
  onTemplate,
  onSetPrice,
}: Readonly<PricingHeaderProps>): ReactElement {
  const t = useTranslations("pricing");
  const tOrders = useTranslations("orders");
  const orders = (
    <Link href="/orders" className="font-semibold text-primary underline">
      {tOrders("title")}
    </Link>
  );
  const current = (
    <Link href={`/orders/${order.id}`} className="font-semibold text-primary underline">
      {tOrders("card.number", { number: order.number })}
    </Link>
  );
  return (
    <>
      <Breadcrumb
        label={t("breadcrumb")}
        items={[
          { key: "orders", content: orders },
          { key: "order", content: current },
          { key: "pricing", content: t("title") },
        ]}
      />
      <header className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-bold text-text">{t("heading", { title: order.title })}</h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={disabled} onClick={onTemplate}>
            {t("actions.template")}
          </Button>
          <Button disabled={disabled} onClick={onSetPrice}>
            {t("actions.setPrice")}
          </Button>
        </div>
      </header>
    </>
  );
}
