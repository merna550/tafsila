"use client";
/** Selection parts of {@link Table}: the header and row checkboxes, the live region and the bulk-action bar. */
import type { ReactElement } from "react";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { cx } from "./styles";
import type { TableSelection } from "./table-types";

/**
 * Toggles one key in a selection set.
 *
 * @param set - The current keys (not changed).
 * @param key - The key to add or remove.
 * @param on - True to add, false to remove.
 * @returns A new set.
 */
export function toggleKey(set: ReadonlySet<string>, key: string, on: boolean): ReadonlySet<string> {
  const next = new Set(set);
  if (on) next.add(key);
  else next.delete(key);
  return next;
}

/**
 * Selects every selectable key, or clears them (greyed rows are never touched).
 *
 * @param selected - The current keys.
 * @param selectable - Keys of rows that can be selected.
 * @param on - True to select all, false to clear them.
 * @returns A new set.
 */
export function toggleAll(
  selected: ReadonlySet<string>,
  selectable: readonly string[],
  on: boolean,
): ReadonlySet<string> {
  const next = new Set(selected);
  for (const key of selectable) {
    if (on) next.add(key);
    else next.delete(key);
  }
  return next;
}

/**
 * Computes the header checkbox state: all, some ("indeterminate") or none.
 *
 * @param selected - The current keys.
 * @param selectable - Keys of rows that can be selected.
 * @returns `true`, `"indeterminate"` or `false`.
 */
export function headerState(
  selected: ReadonlySet<string>,
  selectable: readonly string[],
): boolean | "indeterminate" {
  const count = selectable.filter((key) => selected.has(key)).length;
  if (count === 0) return false;
  return count === selectable.length ? true : "indeterminate";
}

/** Props for {@link SelectAllBox}. */
interface SelectAllProps<Row> {
  /** The selection config. */
  readonly selection: TableSelection<Row>;
  /** Keys of rows that can be selected. */
  readonly selectable: readonly string[];
}

/**
 * Renders the checkbox of the header cell (mixed when only some rows are selected).
 *
 * @param props - Selection config and the selectable keys.
 * @returns The checkbox.
 */
export function SelectAllBox<Row>({ selection, selectable }: Readonly<SelectAllProps<Row>>): ReactElement {
  const state = headerState(selection.selected, selectable);
  return (
    <Checkbox
      aria-label={selection.labels.selectAll}
      checked={state}
      disabled={selectable.length === 0}
      onCheckedChange={(value) =>
        selection.onChange(toggleAll(selection.selected, selectable, value === true))
      }
    />
  );
}

/** Props for {@link SelectRowBox}. */
interface SelectRowProps<Row> {
  /** The selection config. */
  readonly selection: TableSelection<Row>;
  /** The row. */
  readonly row: Row;
  /** The row key. */
  readonly rowKey: string;
}

/**
 * Renders the checkbox of one row, named by the screen (for example "Select Salma").
 *
 * @param props - Selection config, row and row key.
 * @returns The checkbox.
 */
export function SelectRowBox<Row>({ selection, row, rowKey }: Readonly<SelectRowProps<Row>>): ReactElement {
  return (
    <Checkbox
      aria-label={selection.labels.selectRow(row)}
      checked={selection.selected.has(rowKey)}
      disabled={selection.isDisabled?.(row) === true}
      onCheckedChange={(value) => selection.onChange(toggleKey(selection.selected, rowKey, value === true))}
    />
  );
}

/**
 * Renders the polite live region that announces how many rows are selected, and the bulk bar while any is.
 *
 * @param props - The selection config.
 * @returns The region and the bar.
 */
export function SelectionBar<Row>({ selection }: Readonly<{ selection: TableSelection<Row> }>): ReactElement {
  const count = selection.selected.size;
  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {count > 0 ? selection.labels.selectedCount(count) : ""}
      </div>
      {count > 0 ? (
        <div
          data-testid="table-bulk-bar"
          className={cx(
            "sticky bottom-4 z-sticky mt-4 flex flex-wrap items-center gap-3 rounded-lg bg-text px-4 py-2 text-surface shadow-card animate-rise",
          )}
        >
          <span className="me-auto text-base font-semibold">{selection.labels.selectedCount(count)}</span>
          {selection.actions}
          <Button
            variant="text"
            className="text-surface hover:bg-text"
            onClick={() => selection.onChange(new Set())}
          >
            {selection.labels.clear}
          </Button>
        </div>
      ) : null}
    </>
  );
}
