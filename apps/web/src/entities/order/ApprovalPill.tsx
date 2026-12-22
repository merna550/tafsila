/** The small "waiting for approval" / "approved" pill of an order, from the live approval link's status (FR-WS-20). */
import type { Order } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link ApprovalPill}. */
export interface ApprovalPillProps {
  /** The order's `approvalStatus`; nothing is drawn for null or missing. */
  readonly status: Order["approvalStatus"];
  /** Extra classes (sizing). */
  readonly className?: string;
}

/**
 * Draws the pill: any state before approval reads "waiting for approval", approved reads "approved".
 *
 * @param props - The status.
 * @returns The pill, or null when the order has no live link.
 */
export function ApprovalPill({ status, className = "" }: Readonly<ApprovalPillProps>): ReactElement | null {
  const t = useTranslations("orderApproval.pill");
  if (!status) return null;
  const approved = status === "approved";
  const tone = approved
    ? "bg-order-delivered-soft text-order-delivered-ink"
    : "bg-order-waiting-soft text-order-waiting-ink";
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone} ${className}`}>
      {approved ? t("approved") : t("waiting")}
    </span>
  );
}
