/** A bar that splits the collected money by payment method, with a legend of the shares. */
import { ORDER_PAYMENT_METHODS, type MethodSplit, type OrderPaymentMethod } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link MethodSplitBar}. */
interface MethodSplitBarProps {
  /** Whole percents per method, adding up to 100 (all zero when nothing was collected). */
  readonly split: MethodSplit;
}

/** The token background of each method's segment. */
const SEGMENT_CLASS: Readonly<Record<OrderPaymentMethod, string>> = {
  cash: "bg-primary",
  instapay: "bg-order-measuring",
  wallet: "bg-order-fitting",
  bank: "bg-order-ready",
  other: "bg-accent",
};

/**
 * Renders the bar and a legend line per method that has a share; with nothing collected it says so instead.
 *
 * @param props - The split.
 * @returns The bar.
 */
export function MethodSplitBar({ split }: Readonly<MethodSplitBarProps>): ReactElement {
  const t = useTranslations("payments.cards");
  const tMethod = useTranslations("orders.paymentDialog.methods");
  const shown = ORDER_PAYMENT_METHODS.filter((method) => split[method] > 0);
  if (shown.length === 0) return <span className="text-sm font-normal text-muted">{t("methodEmpty")}</span>;
  return (
    <span className="flex flex-col gap-2">
      <span className="flex h-3 overflow-hidden rounded-full bg-line" aria-hidden="true">
        {shown.map((method) => (
          <span
            key={method}
            className={SEGMENT_CLASS[method]}
            style={{ width: `${String(split[method])}%` }}
          />
        ))}
      </span>
      <span className="flex flex-wrap gap-x-3 text-sm font-normal text-muted">
        {shown.map((method) => (
          <span key={method} data-method={method}>
            {tMethod(method)} {split[method]}%
          </span>
        ))}
      </span>
    </span>
  );
}
