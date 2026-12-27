/** Chip: a standalone toggle pill (filters, kinds); selection is exposed with `aria-pressed`. */
import type { ButtonHTMLAttributes, ReactElement } from "react";
import { DISABLED, FOCUS_RING, PRESS_CLASSES, cx } from "./styles";

/** Props for {@link Chip}: native button props plus the selected state. */
export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Whether the chip is currently selected. */
  readonly selected: boolean;
}

/**
 * Renders a pill toggle with a 44px touch target.
 *
 * @param props - Button props plus `selected`.
 * @returns The chip button.
 * @example
 * <Chip selected={kind === "all"} onClick={() => setKind("all")}>{t("all")}</Chip>
 */
export function Chip({ selected, className, type = "button", ...rest }: Readonly<ChipProps>): ReactElement {
  const classes = cx(
    PRESS_CLASSES,
    "inline-flex min-h-11 items-center justify-center rounded-full border px-4 text-base font-semibold",
    selected
      ? "border-transparent bg-primary-soft text-primary"
      : "border-line bg-surface text-text hover:bg-surface-hover",
    FOCUS_RING,
    DISABLED,
    className,
  );
  return <button type={type} aria-pressed={selected} className={classes} {...rest} />;
}
