"use client";
/** The entry to the approval screen, handed to the order page as an element so the orders feature never imports this one. */
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/**
 * A button-looking link to /orders/{id}/approval.
 *
 * @param props - The order id.
 * @param props.orderId - Order id.
 * @returns The link.
 */
export function ApprovalLink({ orderId }: Readonly<{ orderId: string }>): ReactElement {
  const t = useTranslations("orderApproval");
  return (
    <Link href={`/orders/${orderId}/approval`}>
      <Button variant="secondary">{t("open")}</Button>
    </Link>
  );
}
