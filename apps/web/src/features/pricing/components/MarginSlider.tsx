/** The margin slider: a native range input (keyboard arrows move it by one step) coloured with the theme's accent, filling from the inline start so it follows the page direction. */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { SLIDER_MAX_PERCENT, SLIDER_STEP_PERCENT } from "../model/pricing-draft";

/** Props for {@link MarginSlider}. */
export interface MarginSliderProps {
  /** Id for the label that points at it. */
  readonly id: string;
  /** Current margin in percent; above the slider's end it rests at the end. */
  readonly value: number;
  /** Called with the new margin. */
  readonly onChange: (percent: number) => void;
}

/**
 * Renders the slider from 0 to 200 percent.
 *
 * @param props - Value and handler.
 * @returns The range input.
 */
export function MarginSlider({ id, value, onChange }: Readonly<MarginSliderProps>): ReactElement {
  const t = useTranslations("pricing.margin");
  return (
    <input
      id={id}
      type="range"
      min={0}
      max={SLIDER_MAX_PERCENT}
      step={SLIDER_STEP_PERCENT}
      value={Math.min(value, SLIDER_MAX_PERCENT)}
      aria-valuetext={t("valueText", { percent: value })}
      onChange={(event) => onChange(Number(event.target.value))}
      className="h-11 w-full min-w-0 cursor-pointer accent-accent"
    />
  );
}
