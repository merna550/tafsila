/** Button: the single button component used across Tafsila (variants instead of ad-hoc styles). */
import type { ButtonHTMLAttributes, ReactElement } from "react";
import { DISABLED, FOCUS_RING, PRESS_CLASSES, cx } from "./styles";

/** Visual styles a button can take. */
export type ButtonVariant = "primary" | "secondary" | "text" | "danger";

/** Props for {@link Button}: all native button props plus a variant. */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual style; defaults to "primary". */
  readonly variant?: ButtonVariant;
}

/** Tailwind classes per variant; logical properties keep RTL and LTR correct. */
export const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover motion-safe:hover:-translate-y-px",
  secondary: "border border-line bg-surface text-text hover:bg-surface-hover",
  text: "text-primary hover:bg-surface-hover",
  danger: "bg-danger text-on-primary hover:opacity-90",
};

/** Shared base classes of every button-looking element (`Button`, `ButtonLink`): one size set, one shape. */
export const BUTTON_BASE_CLASSES = cx(
  PRESS_CLASSES,
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 text-base font-semibold",
);

/**
 * Renders an accessible button with Tafsila's styles.
 *
 * @param props - Native button props plus `variant`.
 * @returns The button element.
 * @example
 * <Button onClick={startUpload}>{t("upload.start")}</Button>
 */
export function Button({
  variant = "primary",
  className,
  type = "button",
  ...rest
}: Readonly<ButtonProps>): ReactElement {
  const classes = cx(BUTTON_BASE_CLASSES, FOCUS_RING, DISABLED, BUTTON_VARIANT_CLASSES[variant], className);
  return <button type={type} className={classes} {...rest} />;
}
