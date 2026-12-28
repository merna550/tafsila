/** The base-size chips (S to XXL) read from the default chart, with the hint under them. */
import { Chip } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/** Props for {@link SizePicker}. */
interface SizePickerProps {
  /** Size labels of the chart, in order. */
  readonly sizes: readonly string[];
  /** The picked size, or "" for none. */
  readonly value: string;
  /** Called with the picked size. */
  readonly onPick: (size: string) => void;
}

/**
 * Renders the chips as a radio group.
 *
 * @param props - Sizes, the picked one and the handler.
 * @returns The picker.
 */
export function SizePicker({ sizes, value, onPick }: Readonly<SizePickerProps>): ReactElement {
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
      <Link
        href="/size-charts"
        target="_blank"
        rel="noopener"
        className="self-start text-sm font-semibold text-primary underline focus-visible:outline-2 focus-visible:outline-focus"
      >
        {t("openChart")}
      </Link>
    </div>
  );
}
