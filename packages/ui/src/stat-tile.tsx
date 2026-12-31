"use client";
/** StatTile: one big number with its label, used in dashboards and the admin overview. */
import type { HTMLAttributes, ReactElement, ReactNode } from "react";
import { cx } from "./styles";
import { useCountUp } from "./use-count-up";

/** Props for {@link StatTile}. */
export interface StatTileProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** What the number counts (already translated). */
  readonly label: ReactNode;
  /** The number, or a placeholder such as "-" while it loads; not needed with `countUp`. */
  readonly value?: ReactNode;
  /** A number to count up to on mount; replaces `value`. The final text is always readable by a screen reader. */
  readonly countUp?: number;
  /** Formats the counted number for display (money, grouping); defaults to the plain number. */
  readonly format?: (value: number) => string;
  /** A short line under the number, for example the change since last month. */
  readonly hint?: ReactNode;
}

/** Props for {@link CountedValue}. */
interface CountedValueProps {
  /** The final number. */
  readonly target: number;
  /** Formats a number for display. */
  readonly format: (value: number) => string;
}

/**
 * Shows the counting number visually and the final text for screen readers, so assistive tech never hears the steps.
 *
 * @param props - Target and formatter.
 * @returns The two spans.
 */
function CountedValue({ target, format }: Readonly<CountedValueProps>): ReactElement {
  const shown = useCountUp(target);
  return (
    <>
      <span className="sr-only">{format(target)}</span>
      <span aria-hidden="true">{format(shown)}</span>
    </>
  );
}

/**
 * Renders a label with a large value under it, as a small group a screen reader reads as "label: value".
 *
 * @param props - Label, value, optional hint and native div props.
 * @returns The tile element.
 * @example
 * <StatTile label={t("admin.stats.users")} value={42} />
 */
export function StatTile({
  label,
  value,
  countUp,
  format = String,
  hint,
  className,
  ...rest
}: Readonly<StatTileProps>): ReactElement {
  return (
    <div
      className={cx(
        "flex flex-col gap-1 rounded-lg border border-line bg-surface p-4 shadow-card",
        className,
      )}
      {...rest}
    >
      <dt className="text-base text-muted">{label}</dt>
      <dd className="m-0 font-heading text-2xl font-bold text-text">
        {countUp === undefined ? value : <CountedValue target={countUp} format={format} />}
      </dd>
      {hint ? <dd className="m-0 text-sm text-muted">{hint}</dd> : null}
    </div>
  );
}
