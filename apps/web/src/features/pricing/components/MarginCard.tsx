/** The price card: the suggested price and profit, the margin slider and box, "round to 50", and the two actions that set the price on the order or save the lines as a template. */
import { MAX_MARGIN_PERCENT } from "@tafsila/schemas";
import { Button, Card } from "@tafsila/ui";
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
  /** True while saving (the buttons stop). */
  readonly busy: boolean;
  /** Called with a new margin. */
  readonly onMargin: (percent: number) => void;
  /** Turns the rounding on or off. */
  readonly onRounded: (rounded: boolean) => void;
  /** Sets the price on the order. */
  readonly onSetPrice: () => void;
  /** Opens the save-as-template dialog. */
  readonly onTemplate: () => void;
}

/**
 * The margin: its label with the percent box, and the slider.
 *
 * @param props - The margin and its handler.
 * @param props.margin - Markup on cost, a whole percent.
 * @param props.onMargin - Called with a new margin.
 * @returns The control.
 */
function MarginControl({
  margin,
  onMargin,
}: Readonly<{ margin: number; onMargin: (percent: number) => void }>): ReactElement {
  const t = useTranslations("pricing.margin");
  const id = useId();
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-4">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-text">
          {t("title")}
        </label>
        <span className="flex items-center gap-1 font-bold text-text">
          <input
            type="number"
            min={0}
            max={MAX_MARGIN_PERCENT}
            inputMode="numeric"
            aria-label={t("box")}
            className="w-14 rounded-sm bg-transparent text-end outline-none focus-visible:outline-2 focus-visible:outline-focus"
            value={margin}
            onChange={(event) => onMargin(Number(event.target.value))}
          />
          <span aria-hidden="true">%</span>
        </span>
      </div>
      <MarginSlider id={id} value={margin} onChange={onMargin} />
    </div>
  );
}

/**
 * Renders the card.
 *
 * @param props - The margin, the price and the handlers.
 * @returns The card.
 */
export function MarginCard({
  margin,
  price,
  rounded,
  busy,
  onMargin,
  onRounded,
  onSetPrice,
  onTemplate,
}: Readonly<MarginCardProps>): ReactElement {
  const t = useTranslations("pricing.margin");
  const tActions = useTranslations("pricing.actions");
  const money = useMoney();
  const stopped = busy || price === null;
  return (
    <Card aria-label={t("suggested")} className="gap-4 p-5!">
      <h2 className="m-0 text-lg font-bold text-text">{t("suggested")}</h2>
      <div>
        <p className="m-0 text-2xl font-bold text-text" data-testid="pricing-suggested">
          {price === null ? "–" : money(price.quote.suggestedPiastres)}
        </p>
        <p className="m-0 text-sm text-muted" data-testid="pricing-profit">
          {price === null ? "–" : t("profit", { amount: money(price.profitPiastres) })}
        </p>
      </div>
      <MarginControl margin={margin} onMargin={onMargin} />
      <Button
        variant="secondary"
        className="w-full aria-pressed:border-primary aria-pressed:bg-primary-soft"
        aria-pressed={rounded}
        disabled={price === null}
        onClick={() => onRounded(!rounded)}
      >
        {t("round", { amount: price === null ? "–" : money(price.quote.roundedPiastres) })}
      </Button>
      <Button className="w-full" disabled={stopped} onClick={onSetPrice}>
        {tActions("setPrice")}
      </Button>
      <Button variant="secondary" className="w-full" disabled={stopped} onClick={onTemplate}>
        {tActions("template")}
      </Button>
    </Card>
  );
}
