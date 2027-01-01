/** Types of the shared {@link Table}: columns, groups, sort, selection and the look options. */
import type { ReactNode } from "react";

/** Where a column's value goes when a row becomes a card on a narrow container. */
export type TableCardSlot = "title" | "badge" | "meta" | "note" | "actions" | "hidden";

/** One column of a {@link Table}. */
export interface TableColumn<Row> {
  /** Unique column id. */
  readonly id: string;
  /** Header text (already translated). */
  readonly header: ReactNode;
  /** Renders the cell for a row; called as a function, never mounted as a component type. */
  readonly cell: (row: Row) => ReactNode;
  /** True for numbers, so they align to the end of the cell. */
  readonly numeric?: boolean;
  /** Cell alignment; wins over `numeric`. */
  readonly align?: "start" | "center" | "end";
  /** Renders the cell as `<th scope="row">` (the name of the row). */
  readonly rowHeader?: boolean;
  /** Keeps the column in view while a wide grid scrolls sideways (use on the first column). */
  readonly sticky?: boolean;
  /** Tints the column (for example the base size of a size chart). */
  readonly highlight?: boolean;
  /** Makes the column sortable: the comparable value of a row (`null` sorts last). */
  readonly sortValue?: (row: Row) => string | number | null;
  /** Place of the value on a card; defaults to "meta" (label and value). */
  readonly card?: TableCardSlot;
}

/** A titled run of rows (one `tbody`). */
export interface TableGroup<Row> {
  /** Unique group id. */
  readonly id: string;
  /** Group title (already translated). */
  readonly header: ReactNode;
  /** The rows of the group. */
  readonly rows: readonly Row[];
}

/** Direction of a sort. */
export type SortDirection = "asc" | "desc";

/** Sort state and its change handler; the screen sorts its rows (see `useTableSort`). */
export interface TableSort {
  /** Id of the sorted column, or null for the original order. */
  readonly columnId: string | null;
  /** Direction of the sort. */
  readonly direction: SortDirection;
  /** Called with the next state when a header is activated (null columns mean the original order). */
  readonly onChange: (next: { columnId: string | null; direction: SortDirection }) => void;
}

/** Row selection with a bulk-action bar. */
export interface TableSelection<Row> {
  /** Keys of the selected rows. */
  readonly selected: ReadonlySet<string>;
  /** Called with the new set of keys. */
  readonly onChange: (next: ReadonlySet<string>) => void;
  /** Rows that cannot be selected (they are also left out of "select all"). */
  readonly isDisabled?: (row: Row) => boolean;
  /** Texts (already translated). */
  readonly labels: {
    readonly selectAll: string;
    readonly selectRow: (row: Row) => string;
    readonly selectedCount: (count: number) => string;
    readonly clear: string;
  };
  /** Buttons of the bulk bar, shown while something is selected. */
  readonly actions?: ReactNode;
}

/** The end-of-row menu slot of a {@link Table}. */
export interface TableRowActions<Row> {
  /** Accessible title of the column (already translated); visually hidden. */
  readonly label: string;
  /** Renders the menu for a row, usually an `ActionMenu`. */
  readonly render: (row: Row) => ReactNode;
}

/** Look of the table box. */
export type TableLook = "card" | "plain" | "print" | "hidden";

/** Row data: exactly one of `rows` or `groups`. */
export type TableData<Row> =
  | { readonly rows: readonly Row[]; readonly groups?: undefined }
  | { readonly groups: readonly TableGroup<Row>[]; readonly rows?: undefined };

/** Props for {@link Table}. */
export type TableProps<Row> = TableData<Row> & {
  /** Column descriptions, in display order. */
  readonly columns: readonly TableColumn<Row>[];
  /** Returns a stable unique key for a row. */
  readonly getRowKey: (row: Row) => string;
  /** Accessible caption (already translated); visually hidden unless `captionVisible`. */
  readonly caption: string;
  /** Shows the caption above the table. */
  readonly captionVisible?: boolean;
  /** Extra classes for the root. */
  readonly className?: string;
  /** "card" (default) is the white rounded box; "plain" has no box; "print" no shadow or scroll box; "hidden" is for screen readers only. */
  readonly look?: TableLook;
  /** "scroll" (default) scrolls sideways when narrow; "cards" turns each row into a card on a narrow container. */
  readonly narrow?: "cards" | "scroll";
  /** Row height; defaults to comfortable. */
  readonly density?: "comfortable" | "compact";
  /** Makes columns with `sortValue` sortable. */
  readonly sort?: TableSort;
  /** Adds checkboxes and the bulk bar. */
  readonly selection?: TableSelection<Row>;
  /** Content under the table inside the box (for example a `TablePagination`). */
  readonly footer?: ReactNode;
  /** Search and filters, shown on top inside the box (above the header band). */
  readonly toolbar?: ReactNode;
  /** Shown in the box instead of the rows when there are none, so the toolbar above it keeps its place (and focus) while a search finds nothing. */
  readonly empty?: ReactNode;
  /** A quiet menu at the end of every row (and at the foot of its card). */
  readonly rowActions?: TableRowActions<Row>;
  /** Extra attributes for a row of the table (not of its card). */
  readonly rowProps?: (row: Row) => { "data-testid"?: string; "data-voided"?: true };
};
