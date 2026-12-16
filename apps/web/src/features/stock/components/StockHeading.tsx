/** Heading of the stock screen: the title, one line with the item count, the low count and the value, and the two actions. */
import { PageHeader } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { useMoney } from "@/entities/order";

/** Props for {@link StockHeading}. */
interface StockHeadingProps {
  /** Items held, or null while loading. */
  readonly count: number | null;
  /** Items at or below their low level. */
  readonly low: number;
  /** Stock value in piastres; null when the caller may not see money (the part is left out). */
  readonly valuePiastres: number | null;
  /** The "log a purchase" and "add item" buttons. */
  readonly actions: ReactNode;
}

/**
 * Renders the page header.
 *
 * @param props - Counts, value and actions.
 * @returns The header.
 */
export function StockHeading({
  count,
  low,
  valuePiastres,
  actions,
}: Readonly<StockHeadingProps>): ReactElement {
  const t = useTranslations("stock");
  const money = useMoney();
  const parts =
    count === null
      ? []
      : [
          t("summary.count", { count }),
          t("summary.ok", { count: Math.max(0, count - low) }),
          ...(valuePiastres === null ? [] : [t("summary.value", { value: money(valuePiastres) })]),
        ];
  return <PageHeader title={t("title")} description={parts.join(" · ")} actions={actions} />;
}
