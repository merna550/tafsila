/** Select: a themed dropdown built on Radix Select (keyboard, typeahead and screen-reader support included). */
import * as RadixSelect from "@radix-ui/react-select";
import type { ReactElement, ReactNode } from "react";
import { CheckIcon, ChevronDownIcon } from "./icons";
import { FIELD_BASE, cx } from "./styles";

/** One choice in a {@link Select}. */
export interface SelectOption {
  /** Value reported on change; must not be an empty string. */
  readonly value: string;
  /** Text shown to the user (already translated). */
  readonly label: string;
  /** When true the option cannot be chosen. */
  readonly disabled?: boolean;
}

/** Props for {@link Select}. */
export interface SelectProps {
  /** The choices. */
  readonly options: readonly SelectOption[];
  /** Controlled value. */
  readonly value?: string;
  /** Initial value when uncontrolled. */
  readonly defaultValue?: string;
  /** Called with the new value. */
  readonly onValueChange?: (value: string) => void;
  /** Text shown while nothing is chosen (already translated). */
  readonly placeholder?: string;
  /** Text shown in the open list when `options` is empty, for example "No options yet" (already translated). */
  readonly emptyLabel?: string;
  /** Slot under `emptyLabel` for an action that fills the list, for example an "Add" button. */
  readonly emptyAction?: ReactNode;
  /** Id of the trigger, so a label can point at it. */
  readonly id?: string;
  /** Form field name (renders a hidden native select for forms). */
  readonly name?: string;
  /** Disables the control. */
  readonly disabled?: boolean;
  /** Reading direction of the menu; pass the page direction ("rtl" for Arabic). */
  readonly dir?: "rtl" | "ltr";
  /** Extra classes for the trigger. */
  readonly className?: string;
  /** Id of the element describing the field (hint or error). */
  readonly "aria-describedby"?: string;
  /** Marks the field as invalid. */
  readonly "aria-invalid"?: boolean;
  /** Accessible name when there is no visible label (already translated). */
  readonly "aria-label"?: string;
}

/** Classes of the open list. */
const CONTENT_CLASSES =
  "z-popover origin-(--radix-select-content-transform-origin) state-open:animate-pop-in state-closed:animate-pop-out max-h-72 min-w-(--radix-select-trigger-width) overflow-hidden rounded-md border border-line bg-surface shadow-popover";

/** Classes of one option. */
const ITEM_CLASSES =
  "relative flex min-h-11 cursor-pointer select-none items-center gap-2 ps-8 pe-3 text-base text-text outline-none data-highlighted:bg-surface-hover data-disabled:opacity-50";

/**
 * Renders what the open list shows when there are no options: a short label and a slot for an action.
 *
 * @param props - The label and the action.
 * @param props.label - Text such as "No options yet" (already translated).
 * @param props.action - Action that fills the list, for example an "Add" button.
 * @returns The empty-state block, or nothing when both are missing.
 */
export function SelectEmpty({
  label,
  action,
}: Readonly<{ label?: string; action?: ReactNode }>): ReactElement | null {
  if (label === undefined && action === undefined) return null;
  return (
    <div className="flex flex-col items-start gap-2 p-3 text-base text-muted">
      {label !== undefined && <p>{label}</p>}
      {action}
    </div>
  );
}

/**
 * Renders a dropdown of options.
 *
 * @param props - Options, value handlers and field attributes.
 * @returns The select element.
 * @example
 * <Select options={cities} placeholder={t("city.pick")} onValueChange={setCity} dir="rtl" />
 */
export function Select({
  options,
  placeholder,
  emptyLabel,
  emptyAction,
  id,
  className,
  dir,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  "aria-label": ariaLabel,
  ...root
}: Readonly<SelectProps>): ReactElement {
  return (
    <RadixSelect.Root dir={dir} {...root}>
      <RadixSelect.Trigger
        id={id}
        aria-describedby={describedBy}
        aria-invalid={invalid}
        aria-label={ariaLabel}
        className={cx(FIELD_BASE, "flex min-h-11 items-center justify-between gap-2 text-start", className)}
      >
        <RadixSelect.Value placeholder={placeholder} />
        <RadixSelect.Icon>
          <ChevronDownIcon className="size-4 text-muted" />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content position="popper" sideOffset={4} className={CONTENT_CLASSES}>
          <RadixSelect.Viewport>
            {options.length === 0 && <SelectEmpty label={emptyLabel} action={emptyAction} />}
            {options.map((option) => (
              <RadixSelect.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className={ITEM_CLASSES}
              >
                <RadixSelect.ItemIndicator className="absolute start-2">
                  <CheckIcon className="size-4 text-primary" />
                </RadixSelect.ItemIndicator>
                <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
}
