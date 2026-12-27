/** The base-size chips (S to XXL) read from the default chart, with the hint under them. */
import { Chip } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link SizePicker}. */
interface SizePickerProps {
  /** Size labels of the chart, in order. */
  readonly sizes: readonly string[];
  /** The picked size, or "" for none. */
  readonly value: string;
  /** Called with the picked size. */
  readonly onPick: (size: string) => void;
  /** Name of the chart (shows when the values are demo values). */
  readonly chartName: string;
}

/**
 * Renders the chips as a radio group.
 *
 * @param props - Sizes, the picked one and the handler.
 * @returns The picker.
 */
export function SizePicker({ sizes, value, onPick, chartName }: Readonly<SizePickerProps>): ReactElement {
  const t = useTranslations("measurements.sizes");
  return (
    <div className="flex flex-col gap-2">
      <span id="size-picker-label" className="text-sm font-semibold text-text">
        {t("label")}
      </span>
      <div role="radiogroup" aria-labelledby="size-picker-label" className="flex flex-wrap gap-2">
        {sizes.map((size) => (
          <Chip
            key={size}
            selected={size === value}
            role="radio"
            aria-checked={size === value}
            aria-pressed={undefined}
            onClick={() => onPick(size)}
            className="min-w-16"
          >
            {size}
          </Chip>
        ))}
      </div>
      <p className="text-sm text-muted">{value ? t("hint", { size: value }) : t("pick")}</p>
      <p className="text-xs text-muted">{t("chart", { name: chartName })}</p>
    </div>
  );
}
