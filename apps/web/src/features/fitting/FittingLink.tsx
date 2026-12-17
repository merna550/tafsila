"use client";
/** The entry to the fitting screen, handed to the order page as an element so the orders feature never imports this one. */
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/**
 * A button-looking link to /orders/{id}/fitting.
 *
 * @param props - The order id.
 * @param props.orderId - Order id.
 * @returns The link.
 */
export function FittingLink({ orderId }: Readonly<{ orderId: string }>): ReactElement {
  const t = useTranslations("fitting");
  return (
    <Link href={`/orders/${orderId}/fitting`}>
      <Button variant="secondary">{t("open")}</Button>
    </Link>
  );
}
