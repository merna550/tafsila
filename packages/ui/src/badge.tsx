/** Badge: a small status label (a coloured tone plus text, never colour alone). */
import type { HTMLAttributes, ReactElement } from "react";
import { cx } from "./styles";

/** Tones a badge can take. */
export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";

/** Props for {@link Badge}. */
export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** Colour meaning; defaults to "neutral". */
  readonly tone?: BadgeTone;
}

/** Tailwind classes per tone (ink on its soft fill keeps AA contrast; the text says the state, not the colour alone). */
export const BADGE_TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-surface-hover text-muted",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-primary-soft text-primary",
};

/**
 * Renders a small status label.
 *
 * @param props - Tone, text and native span props.
 * @returns The badge element.
 * @example
 * <Badge tone="success">{t("order.paid")}</Badge>
 */
export function Badge({ tone = "neutral", className, ...rest }: Readonly<BadgeProps>): ReactElement {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full px-2.5 text-xs font-medium",
        BADGE_TONE_CLASSES[tone],
        className,
      )}
      {...rest}
    />
  );
}
