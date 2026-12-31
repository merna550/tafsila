"use client";
/** SegmentedControl: a small row of exclusive choices (a filter), each a toggle button with `aria-pressed`. */
import { useRef, type ReactElement, type ReactNode } from "react";
import { DISABLED, FOCUS_RING, PRESS_CLASSES, cx } from "./styles";
import { indicatorStyle, useSlidingIndicator } from "./use-sliding-indicator";

/** One choice of a {@link SegmentedControl}. */
export interface Segment<Value extends string> {
  /** Unique value of the choice. */
  readonly value: Value;
  /** Button text (already translated). */
  readonly label: ReactNode;
  /** When true the choice is shown but cannot be picked (for example a feature that is coming). */
  readonly disabled?: boolean;
}

/** Props for {@link SegmentedControl}. */
export interface SegmentedControlProps<Value extends string> {
  /** The choices, in order. */
  readonly options: readonly Segment<Value>[];
  /** The chosen value. */
  readonly value: Value;
  /** Called with the value of the clicked choice. */
  readonly onChange: (value: Value) => void;
  /** Accessible name of the group (already translated). */
  readonly label: string;
  /** Extra classes for the group. */
  readonly className?: string;
  /** Spreads the choices over the full width of the group, each taking an equal share. */
  readonly fill?: boolean;
}

/**
 * Renders the choices as a group of toggle buttons; exactly one has `aria-pressed="true"`.
 *
 * @param props - Options, current value, change handler and the group label.
 * @returns The group element.
 * @example
 * <SegmentedControl label={t("filter")} value={filter} onChange={setFilter} options={[{ value: "all", label: t("all") }]} />
 */
export function SegmentedControl<Value extends string>({
  options,
  value,
  onChange,
  label,
  className,
  fill = false,
}: Readonly<SegmentedControlProps<Value>>): ReactElement {
  const groupRef = useRef<HTMLDivElement>(null);
  const box = useSlidingIndicator(groupRef, '[aria-pressed="true"]', value);
  return (
    <div
      ref={groupRef}
      role="group"
      aria-label={label}
      className={cx(
        "relative gap-1 rounded-md bg-surface-hover p-1",
        fill ? "flex w-full" : "inline-flex",
        className,
      )}
    >
      <span
        aria-hidden="true"
        data-indicator
        style={indicatorStyle(box)}
        className="pointer-events-none absolute start-0 top-1 bottom-1 rounded-md bg-surface shadow-card transition-transform duration-base ease-standard"
      />
      {options.map((option) => {
        const pressed = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={pressed}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            className={cx(
              `relative min-h-11 rounded-md px-4 text-base font-semibold ${PRESS_CLASSES}`,
              fill && "flex-1",
              pressed ? "text-text" : "text-muted hover:text-text",
              FOCUS_RING,
              DISABLED,
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
