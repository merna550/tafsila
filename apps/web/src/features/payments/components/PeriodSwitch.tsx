/** The period switch of the payments page: this month, 3 months, this year. */
import { SegmentedControl } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { PERIODS, type Period } from "../model/period";

/** Props for {@link PeriodSwitch}. */
interface PeriodSwitchProps {
  /** The chosen period. */
  readonly value: Period;
  /** Called with the chosen period. */
  readonly onChange: (period: Period) => void;
}

/**
 * Renders the three periods as a segmented control.
 *
 * @param props - The value and the change handler.
 * @returns The control.
 */
export function PeriodSwitch({ value, onChange }: Readonly<PeriodSwitchProps>): ReactElement {
  const t = useTranslations("payments.period");
  return (
    <SegmentedControl
      label={t("label")}
      value={value}
      onChange={onChange}
      options={PERIODS.map((period) => ({ value: period, label: t(period) }))}
    />
  );
}
