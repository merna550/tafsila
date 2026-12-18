"use client";
/** The entry to the pricing screen, handed to the order page as an element so the orders feature never imports this one. */
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/**
 * A button-looking link to /orders/{id}/pricing.
 *
 * @param props - The order id.
 * @param props.orderId - Order id.
 * @returns The link.
 */
export function PricingLink({ orderId }: Readonly<{ orderId: string }>): ReactElement {
  const t = useTranslations("pricing");
  return (
    <Link href={`/orders/${orderId}/pricing`}>
      <Button variant="secondary">{t("open")}</Button>
    </Link>
  );
}

/**
 * A small text link "price it from cost" for the order form, under the price field.
 *
 * @param props - The order id.
 * @param props.orderId - Order id.
 * @returns The link.
 */
export function PriceFromCostLink({ orderId }: Readonly<{ orderId: string }>): ReactElement {
  const t = useTranslations("pricing");
  return (
    <Link href={`/orders/${orderId}/pricing`} className="text-sm font-semibold text-primary underline">
      {t("fromCost")}
    </Link>
  );
}
