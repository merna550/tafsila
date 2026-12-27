/** A table on wide screens and a list of cards on narrow ones (under 640 px), both built from the same columns. */
import { Table, type TableColumn } from "@tafsila/ui";
import { Fragment, type ReactElement } from "react";

/** Id of the column that holds a row's buttons; on a card it takes the full width without a label. */
const ACTIONS_COLUMN = "actions";

/** Props for {@link ResponsiveTable}. */
interface ResponsiveTableProps<Row> {
  /** Columns, in order. */
  readonly columns: readonly TableColumn<Row>[];
  /** The rows. */
  readonly rows: readonly Row[];
  /** Stable key of a row. */
  readonly getRowKey: (row: Row) => string;
  /** Accessible caption of the table. */
  readonly caption: string;
}

/**
 * One row as a card: each column is a label and its value; the actions column is a footer.
 *
 * @param props - The columns and the row.
 * @returns A list item.
 */
function RowCard<Row>({
  columns,
  row,
}: Readonly<{ columns: readonly TableColumn<Row>[]; row: Row }>): ReactElement {
  const actions = columns.find((column) => column.id === ACTIONS_COLUMN);
  return (
    <li className="flex flex-col gap-2 p-4">
      <dl className="grid grid-cols-2 items-center gap-x-3 gap-y-1 text-sm">
        {columns
          .filter((column) => column.id !== ACTIONS_COLUMN)
          .map((column) => (
            <Fragment key={column.id}>
              <dt className="text-muted">{column.header}</dt>
              <dd>{column.cell(row)}</dd>
            </Fragment>
          ))}
      </dl>
      {actions ? actions.cell(row) : null}
    </li>
  );
}

/**
 * Renders the table (wide screens) and the cards (phones).
 *
 * @param props - Columns, rows, row key and caption.
 * @returns Both layouts; the browser shows one.
 */
export function ResponsiveTable<Row>({
  columns,
  rows,
  getRowKey,
  caption,
}: Readonly<ResponsiveTableProps<Row>>): ReactElement {
  return (
    <>
      <div className="hidden w-full sm:block">
        <Table columns={columns} rows={rows} getRowKey={getRowKey} caption={caption} />
      </div>
      <ul
        aria-label={caption}
        className="w-full divide-y divide-line overflow-hidden rounded-lg border border-transparent shadow-card bg-surface sm:hidden"
      >
        {rows.map((row) => (
          <RowCard key={getRowKey(row)} columns={columns} row={row} />
        ))}
      </ul>
    </>
  );
}
