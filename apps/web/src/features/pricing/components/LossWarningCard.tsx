/** The loss warning: the newest delivered order that earned too little, as information (it links nowhere). */
import { LOSS_MARGIN_PERCENT, type LossOrder } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";

/** Props for {@link LossWarningCard}. */
export interface LossWarningCardProps {
  /** The loss to show. */
  readonly loss: LossOrder;
}

/**
 * Renders the red card.
 *
 * @param props - The loss.
 * @returns The card.
 */
export function LossWarningCard({ loss }: Readonly<LossWarningCardProps>): ReactElement {
  const t = useTranslations("pricing.loss");
  const money = useMoney();
  return (
    <section
      aria-label={t("label")}
      role="note"
      className="flex flex-col gap-2 rounded-lg bg-late-soft p-5 text-late-ink"
    >
      <h2 className="m-0 text-lg font-bold">{t("title", { name: loss.title })}</h2>
      <p className="m-0 text-sm">
        {t("body", {
          price: money(loss.pricePiastres),
          cost: money(loss.costPiastres),
          percent: loss.marginPercent,
          threshold: LOSS_MARGIN_PERCENT,
        })}
      </p>
    </section>
  );
}
