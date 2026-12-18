/** The dark margin card: margin slider and box, the suggested price, the profit and the "round to 50" button. */
import { MAX_MARGIN_PERCENT } from "@tafsila/schemas";
import { Input } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useId, type ReactElement } from "react";
import { useMoney } from "@/entities/order";
import type { DraftPrice } from "../model/pricing-draft";
import { MarginSlider } from "./MarginSlider";

/** Props for {@link MarginCard}. */
export interface MarginCardProps {
  /** Markup on cost, a whole percent. */
  readonly margin: number;
  /** The price the draft makes, or null while a line is invalid. */
  readonly price: DraftPrice | null;
  /** True when the price is taken rounded to 50 EGP. */
  readonly rounded: boolean;
  /** Called with a new margin. */
  readonly onMargin: (percent: number) => void;
  /** Turns the rounding on or off. */
  readonly onRounded: (rounded: boolean) => void;
}

/**
 * Renders the card on the ink colour of the theme.
 *
 * @param props - The margin, the price and the handlers.
 * @returns The card.
 */
export function MarginCard({
  margin,
  price,
  rounded,
  onMargin,
  onRounded,
}: Readonly<MarginCardProps>): ReactElement {
  const t = useTranslations("pricing.margin");
  const money = useMoney();
  const id = useId();
  return (
    <section aria-label={t("title")} className="flex flex-col gap-4 rounded-lg bg-text p-6 text-surface">
      <div className="flex items-center gap-4">
        <label htmlFor={id} className="shrink-0 text-sm text-line">
          {t("title")}
        </label>
        <MarginSlider id={id} value={margin} onChange={onMargin} />
      </div>
      <div className="flex items-center gap-2">
        <Input
          type="number"
          min={0}
          max={MAX_MARGIN_PERCENT}
          inputMode="numeric"
          className="w-24! text-text"
          aria-label={t("box")}
          value={margin}
          onChange={(event) => onMargin(Number(event.target.value))}
        />
        <span className="text-2xl font-bold" aria-hidden="true">
          %
        </span>
      </div>
      <div className="border-t border-line/30 pt-4">
        <p className="m-0 text-sm text-line">{t("suggested")}</p>
        <p className="m-0 text-2xl font-bold" data-testid="pricing-suggested">
          {price === null ? "–" : money(price.quote.suggestedPiastres)}
        </p>
        <p className="m-0 text-sm text-line" data-testid="pricing-profit">
          {price === null ? "–" : t("profit", { amount: money(price.profitPiastres) })}
        </p>
      </div>
      <button
        type="button"
        aria-pressed={rounded}
        disabled={price === null}
        onClick={() => onRounded(!rounded)}
        className="min-h-11 rounded-md border border-line/40 bg-transparent px-4 text-sm font-semibold text-surface hover:bg-surface/10 focus-visible:outline-2 focus-visible:outline-focus aria-pressed:bg-surface aria-pressed:text-text"
      >
        {price === null
          ? t("round", { amount: "–" })
          : t("round", { amount: money(price.quote.roundedPiastres) })}
      </button>
    </section>
  );
}
