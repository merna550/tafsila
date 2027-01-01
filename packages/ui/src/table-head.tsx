"use client";
/** Header row of {@link Table}: column titles, the sort button and the select-all checkbox. */
import type { ReactElement } from "react";
import { ChevronDownIcon } from "./icons";
import { FOCUS_RING, cx } from "./styles";
import { SelectAllBox } from "./table-selection";
import type { SortDirection, TableColumn, TableSelection, TableSort } from "./table-types";
import { nextSort } from "./use-table-sort";

/**
 * Text alignment class of a column.
 *
 * @param column - The column.
 * @returns A logical alignment class.
 */
export function alignClass<Row>(column: TableColumn<Row>): string {
  const align = column.align ?? (column.numeric ? "end" : "start");
  return { start: "text-start", center: "text-center", end: "text-end" }[align];
}

/**
 * Maps a sort direction to the `aria-sort` value.
 *
 * @param direction - "asc" or "desc".
 * @returns The ARIA value.
 */
function ariaSort(direction: SortDirection): "ascending" | "descending" {
  return direction === "asc" ? "ascending" : "descending";
}

/** Props for {@link SortHeader}. */
interface SortHeaderProps<Row> {
  /** The column. */
  readonly column: TableColumn<Row>;
  /** The sort config. */
  readonly sort: TableSort;
}

/**
 * Renders the content of a sortable header: a real button with an arrow on the sorted column.
 *
 * @param props - Column and sort config.
 * @returns The button.
 */
function SortHeader<Row>({ column, sort }: Readonly<SortHeaderProps<Row>>): ReactElement {
  const active = sort.columnId === column.id;
  return (
    <button
      type="button"
      onClick={() =>
        sort.onChange(nextSort({ columnId: sort.columnId, direction: sort.direction }, column.id))
      }
      className={cx(
        "inline-flex min-h-11 items-center gap-1 rounded-sm font-medium",
        active ? "text-primary" : "text-muted hover:text-text",
        FOCUS_RING,
      )}
    >
      {column.header}
      <ChevronDownIcon
        className={cx(
          "size-4",
          active ? "" : "opacity-40",
          active && sort.direction === "asc" && "rotate-180",
        )}
      />
    </button>
  );
}

/** Props for {@link TableHead}. */
interface TableHeadProps<Row> {
  /** The columns. */
  readonly columns: readonly TableColumn<Row>[];
  /** Makes columns with `sortValue` sortable. */
  readonly sort?: TableSort;
  /** Adds the select-all column. */
  readonly selection?: TableSelection<Row>;
  /** Keys of rows that can be selected. */
  readonly selectable: readonly string[];
  /** True for the white box look (the header gets the light band). */
  readonly band: boolean;
  /** Title of the end-of-row menu column, when the table has one. */
  readonly actionsLabel?: string;
}

/**
 * Renders the `thead`: `th scope="col"`, `aria-sort` on the sorted one only.
 *
 * @param props - Columns, sort, selection and look.
 * @returns The thead element.
 */
export function TableHead<Row>({
  columns,
  sort,
  selection,
  selectable,
  band,
  actionsLabel,
}: Readonly<TableHeadProps<Row>>): ReactElement {
  return (
    <thead className={cx(band && "bg-background")}>
      <tr>
        {selection ? (
          <th scope="col" className="w-11 border-b border-line px-4 py-2">
            <SelectAllBox selection={selection} selectable={selectable} />
          </th>
        ) : null}
        {columns.map((column) => {
          const sorted = sort?.columnId === column.id;
          return (
            <th
              key={column.id}
              scope="col"
              aria-sort={sorted && sort ? ariaSort(sort.direction) : undefined}
              className={cx(
                "whitespace-nowrap border-b border-line px-4 text-sm text-muted",
                band ? "py-3 font-medium" : "py-2 font-semibold",
                alignClass(column),
                column.sticky && "sticky start-0 z-10 bg-background",
              )}
            >
              {sort && column.sortValue ? <SortHeader column={column} sort={sort} /> : column.header}
            </th>
          );
        })}
        {actionsLabel === undefined ? null : (
          <th scope="col" className="w-12 border-b border-line px-2 py-3">
            <span className="sr-only">{actionsLabel}</span>
          </th>
        )}
      </tr>
    </thead>
  );
}
