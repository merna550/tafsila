/** Small cells shared by the clients table and the client cards: the balance pill and the "last measured" text. */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import type { LastMeasured } from "../model/client-view";

/** Props for {@link BalancePill}. */
interface BalancePillProps {
  /** What she owes, in piastres. */
  readonly balance: number;
  /** True when one of her orders is late. */
  readonly overdue: boolean;
  /** Money formatter; defaults to the page's own (pass one to share it with the caller). */
  readonly format?: (piastres: number) => string;
}

/**
 * The balance as a pill: amber when she owes, the late colours when overdue, a dash when nothing is owed.
 *
 * @param props - The balance and the late flag.
 * @returns The pill, or a dash.
 */
export function BalancePill({ balance, overdue, format }: Readonly<BalancePillProps>): ReactElement {
  const t = useTranslations("clients.balance");
  const money = useMoney();
  if (balance <= 0) return <span className="text-muted">—</span>;
  const text = (format ?? money)(balance);
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-sm font-semibold ${
        overdue ? "bg-late-soft text-late-ink" : "bg-order-waiting-soft text-order-waiting-ink"
      }`}
    >
      {overdue ? t("late", { amount: text }) : text}
    </span>
  );
}

/**
 * The last-measured text: relative time, in the late colour when old, "never measured" when she has no set.
 *
 * @param props - The measured state.
 * @returns The text.
 */
export function LastMeasuredText({ measured }: Readonly<{ measured: LastMeasured }>): ReactElement {
  const t = useTranslations("clients.lastMeasured");
  if (measured.state === "never") return <span className="text-late-ink">{t("never")}</span>;
  return <span className={measured.state === "old" ? "text-late-ink" : "text-muted"}>{measured.when}</span>;
}
