/** The status chip of the approval screen: where the live link stands, or that it expired or does not exist. */
import type { OrderApprovalState } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** The states the chip can show. */
export type ChipState = OrderApprovalState["status"] | "expired" | "none";

/** Props for {@link ApprovalStatusChip}. */
export interface ApprovalStatusChipProps {
  /** The live link, or null when the order has none. */
  readonly approval: OrderApprovalState | null;
  /** The current time (passed in so tests control it). */
  readonly now: Date;
}

/** Classes and dot colour per state, from the design tokens. */
const STYLES: Readonly<Record<ChipState, { chip: string; dot: string }>> = {
  none: { chip: "bg-surface-hover text-muted", dot: "bg-muted" },
  sent: { chip: "bg-primary-soft text-primary", dot: "bg-info" },
  opened: { chip: "bg-order-waiting-soft text-order-waiting-ink", dot: "bg-order-waiting" },
  noted: { chip: "bg-order-waiting-soft text-order-waiting-ink", dot: "bg-order-waiting" },
  approved: { chip: "bg-order-delivered-soft text-order-delivered-ink", dot: "bg-success" },
  expired: { chip: "bg-late-soft text-late-ink", dot: "bg-danger" },
};

/**
 * Decides the chip's state: an approved link stays approved; any other link past its expiry reads "expired".
 *
 * @param approval - The live link, or null.
 * @param now - The current time.
 * @returns The state.
 */
export function chipState(approval: OrderApprovalState | null, now: Date): ChipState {
  if (!approval) return "none";
  if (approval.status !== "approved" && new Date(approval.expiresAt) <= now) return "expired";
  return approval.status;
}

/**
 * Draws the chip.
 *
 * @param props - The link and the current time.
 * @returns The chip.
 */
export function ApprovalStatusChip({ approval, now }: Readonly<ApprovalStatusChipProps>): ReactElement {
  const t = useTranslations("orderApproval.status");
  const state = chipState(approval, now);
  const style = STYLES[state];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${style.chip}`}
    >
      <span aria-hidden="true" className={`size-2 rounded-full ${style.dot}`} />
      {t(state)}
    </span>
  );
}
