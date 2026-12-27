"use client";
/** Combobox: a text field that also offers a list to pick from (free text stays allowed), with an optional last "action" row. */
import { useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from "react";
import { comboboxKey } from "./combobox-keys";
import { PlusIcon } from "./icons";
import { FIELD_BASE, cx } from "./styles";

/** One row of the list. */
export interface ComboboxOption {
  /** What the row reports when chosen; must be unique in the list. */
  readonly value: string;
  /** Main text (already translated). */
  readonly label: string;
  /** Second line under the label, for example what is left (already translated). */
  readonly detail?: string;
}

/** A last row that does something instead of choosing a value, for example "Add to stock". */
export interface ComboboxAction {
  /** Text of the row (already translated). */
  readonly label: string;
  /** Runs when the row is chosen. */
  readonly onSelect: () => void;
}

/** Props for {@link Combobox}. */
export interface ComboboxProps {
  /** The text in the field. */
  readonly value: string;
  /** Called with the new text when the user types. */
  readonly onValueChange: (value: string) => void;
  /** The rows to offer; the caller filters them by the text. */
  readonly options: readonly ComboboxOption[];
  /** Called with the row the user chose. */
  readonly onSelectOption: (option: ComboboxOption) => void;
  /** An extra last row. */
  readonly action?: ComboboxAction;
  /** Id of the input, so a label can point at it. */
  readonly id?: string;
  /** Hint inside the empty field (already translated). */
  readonly placeholder?: string;
  /** Disables the field. */
  readonly disabled?: boolean;
  /** Reading direction; pass the page direction. */
  readonly dir?: "rtl" | "ltr";
  /** Accessible name of the list (already translated). */
  readonly listLabel: string;
  /** Id of the element describing the field (hint or error). */
  readonly "aria-describedby"?: string;
  /** Marks the field as invalid. */
  readonly "aria-invalid"?: boolean;
  /** Extra classes for the input. */
  readonly className?: string;
}

/** Classes of the open list: inline under the field, so a dialog's scroll lock cannot cut it off. */
const LIST_CLASSES =
  "absolute inset-x-0 top-full z-popover mt-1 max-h-60 overflow-y-auto rounded-md border border-border bg-surface py-1 shadow-overlay";

/** Classes of one row. */
const ROW_CLASSES =
  "flex min-h-11 cursor-pointer select-none flex-col justify-center px-3 py-1 text-base text-text";

/** A row of the list: an option or the action. */
type Row =
  | { readonly kind: "option"; readonly option: ComboboxOption }
  | { readonly kind: "action"; readonly action: ComboboxAction };

/**
 * Puts the options and the action in one list of rows.
 *
 * @param options - The options.
 * @param action - The extra last row, if any.
 * @returns The rows in the order they are shown.
 */
function rowsOf(options: readonly ComboboxOption[], action: ComboboxAction | undefined): Row[] {
  const rows: Row[] = options.map((option) => ({ kind: "option", option }));
  return action ? [...rows, { kind: "action", action }] : rows;
}

/**
 * The text of one row.
 *
 * @param row - The row.
 * @returns The label and, for an option, its detail.
 */
function RowText({ row }: Readonly<{ row: Row }>): ReactNode {
  if (row.kind === "action") {
    return (
      <span className="flex items-center gap-2 font-semibold text-primary">
        <PlusIcon className="size-4" />
        {row.action.label}
      </span>
    );
  }
  return (
    <>
      <span>{row.option.label}</span>
      {row.option.detail ? <span className="text-sm text-muted">{row.option.detail}</span> : null}
    </>
  );
}

/** Props for {@link RowList}. */
interface RowListProps {
  readonly rows: readonly Row[];
  readonly ids: { readonly list: string; readonly label: string };
  readonly active: number;
  readonly onHover: (index: number) => void;
  readonly onChoose: (row: Row | undefined) => void;
}

/**
 * The open list.
 *
 * @param props - Rows, ids, the highlighted row and handlers.
 * @returns The listbox.
 */
function RowList({ rows, ids, active, onHover, onChoose }: Readonly<RowListProps>): ReactElement {
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <ul ref={listRef} id={ids.list} role="listbox" aria-label={ids.label} className={LIST_CLASSES}>
      {rows.map((row, index) => (
        <li
          key={row.kind === "option" ? row.option.value : "action"}
          id={`${ids.list}-${index}`}
          role="option"
          aria-selected={index === active}
          className={cx(
            ROW_CLASSES,
            index === active && "bg-surface-hover",
            row.kind === "action" && "border-t border-line",
          )}
          // Keeps the focus in the field, so the blur that would close the list does not run before the click.
          onMouseDown={(event) => event.preventDefault()}
          onMouseEnter={() => onHover(index)}
          onClick={() => onChoose(row)}
        >
          <RowText row={row} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Renders a text field with a list of suggestions. The user may pick a row or keep what they typed; Enter on an open list
 * picks the highlighted row and never submits the surrounding form, and Escape closes only the list.
 *
 * @param props - Text, rows, handlers and field attributes.
 * @returns The field with its list.
 * @example
 * <Combobox value={text} onValueChange={setText} options={items} onSelectOption={pick} listLabel={t("fabrics")} />
 */
export function Combobox(props: Readonly<ComboboxProps>): ReactElement {
  const { value, onValueChange, options, onSelectOption, action, id, className, listLabel, dir } = props;
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const rows = rowsOf(options, action);
  const shown = open && rows.length > 0;
  /**
   * Chooses a row: an option reports its value and the text, the action runs.
   *
   * @param row - The chosen row, or undefined to just close the list.
   */
  const choose = (row: Row | undefined): void => {
    setOpen(false);
    setActive(-1);
    if (row?.kind === "option") onSelectOption(row.option);
    else row?.action.onSelect();
  };
  return (
    <div className="relative" dir={dir}>
      <input
        id={id}
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
        aria-describedby={props["aria-describedby"]}
        aria-invalid={props["aria-invalid"]}
        autoComplete="off"
        disabled={props.disabled}
        placeholder={props.placeholder}
        className={cx(FIELD_BASE, "min-h-11", className)}
        value={value}
        onChange={(event) => {
          onValueChange(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => choose(undefined)}
        onKeyDown={(event) => {
          const next = comboboxKey({ key: event.key, open: shown, active, count: rows.length });
          if (next.consume) event.preventDefault();
          setOpen(next.open);
          setActive(next.active);
          const row = rows[active];
          if (next.pick && row) choose(row);
        }}
      />
      {shown ? (
        <RowList
          rows={rows}
          ids={{ list: listId, label: listLabel }}
          active={active}
          onHover={setActive}
          onChoose={choose}
        />
      ) : null}
    </div>
  );
}
