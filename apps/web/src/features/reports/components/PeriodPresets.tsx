/** The preset buttons of the period: last month, 3 months, this year, since the first order. */
import { Chip } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { PRESETS, type PresetKey } from "../model/periods";

/** Props for {@link PeriodPresets}. */
interface PeriodPresetsProps {
  /** The preset that produced the current days, or null when the days were typed. */
  readonly value: PresetKey | null;
  /** Called with the pressed preset. */
  readonly onPick: (preset: PresetKey) => void;
  /** True while the first-order day is being looked up. */
  readonly busy: boolean;
}

/**
 * Renders the buttons; the active one is marked with `aria-pressed`.
 *
 * @param props - The active preset and the handler.
 * @returns The row of buttons.
 */
export function PeriodPresets({ value, onPick, busy }: Readonly<PeriodPresetsProps>): ReactElement {
  const t = useTranslations("reports.presets");
  return (
    <div role="group" aria-label={t("label")} className="flex flex-wrap gap-2">
      {PRESETS.map((preset) => (
        <Chip
          key={preset}
          selected={value === preset}
          className="min-h-10! px-3! text-sm!"
          disabled={busy && preset === "sinceFirstOrder"}
          onClick={() => onPick(preset)}
        >
          {t(preset)}
        </Chip>
      ))}
    </div>
  );
}
