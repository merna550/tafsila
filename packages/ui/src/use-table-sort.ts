"use client";
/** Sorting helpers for {@link Table}: a pure stable sort and a hook that holds the sort state. */
import { useCallback, useMemo, useState } from "react";
import type { SortDirection, TableColumn, TableSort } from "./table-types";

/** Sort state held by {@link useTableSort}. */
interface SortState {
  readonly columnId: string | null;
  readonly direction: SortDirection;
}

/**
 * Compares two values: numbers numerically, text with the locale's collator.
 *
 * @param a - First value (not null).
 * @param b - Second value (not null).
 * @param collator - Collator of the page locale.
 * @returns Negative, zero or positive, like `Array.sort`.
 */
function compareValues(a: string | number, b: string | number, collator: Intl.Collator): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return collator.compare(String(a), String(b));
}

/**
 * Sorts rows by one column: stable, and `null` values last in both directions.
 *
 * @param rows - Rows in their original order (not changed).
 * @param sortValue - The comparable value of a row.
 * @param direction - "asc" or "desc".
 * @param locale - Locale for text comparison (for example "ar").
 * @returns A new sorted array.
 * @example
 * sortRows([{ n: 3 }, { n: 1 }], (r) => r.n, "asc", "en"); // [{ n: 1 }, { n: 3 }]
 */
export function sortRows<Row>(
  rows: readonly Row[],
  sortValue: (row: Row) => string | number | null,
  direction: SortDirection,
  locale: string,
): Row[] {
  const collator = new Intl.Collator(locale, { numeric: true });
  const sign = direction === "asc" ? 1 : -1;
  const keyed = rows.map((row, index) => ({ row, index, value: sortValue(row) }));
  keyed.sort((x, y) => {
    if (x.value === null || y.value === null) {
      if (x.value === y.value) return x.index - y.index;
      return x.value === null ? 1 : -1;
    }
    return sign * compareValues(x.value, y.value, collator) || x.index - y.index;
  });
  return keyed.map((item) => item.row);
}

/**
 * Next sort state when a header is activated: ascending, then descending, then the original order.
 *
 * @param current - Current state.
 * @param columnId - The activated column.
 * @returns The next state.
 */
export function nextSort(current: SortState, columnId: string): SortState {
  if (current.columnId !== columnId) return { columnId, direction: "asc" };
  if (current.direction === "asc") return { columnId, direction: "desc" };
  return { columnId: null, direction: "asc" };
}

/**
 * Holds the sort state of a screen that has all its rows and returns the sorted rows.
 *
 * @param columns - The table columns (those with `sortValue` can be sorted).
 * @param rows - All rows, in their original order.
 * @param locale - Locale for text comparison.
 * @returns The `sort` prop for `Table` and the rows to pass to it.
 * @example
 * const { sort, sortedRows } = useTableSort(columns, rows, "ar");
 * <Table sort={sort} rows={sortedRows} columns={columns} ... />
 */
export function useTableSort<Row>(
  columns: readonly TableColumn<Row>[],
  rows: readonly Row[],
  locale: string,
): { sort: TableSort; sortedRows: readonly Row[] } {
  const [state, setState] = useState<SortState>({ columnId: null, direction: "asc" });
  const onChange = useCallback((next: SortState) => {
    setState(next);
  }, []);
  const sortedRows = useMemo(() => {
    const column = columns.find((item) => item.id === state.columnId);
    if (!column?.sortValue) return rows;
    return sortRows(rows, column.sortValue, state.direction, locale);
  }, [columns, rows, state, locale]);
  return { sort: { ...state, onChange }, sortedRows };
}
