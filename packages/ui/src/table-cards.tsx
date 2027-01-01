/** Card form of {@link Table}: each row becomes a simple card on a narrow container. */
import type { ReactElement, ReactNode } from "react";
import { SelectRowBox } from "./table-selection";
import type { RowGroup } from "./table-body";
import type { TableCardSlot, TableColumn, TableRowActions, TableSelection } from "./table-types";

/**
 * Picks the columns of one card slot.
 *
 * @param columns - All columns.
 * @param slot - The slot to collect.
 * @returns Columns whose `card` is the slot (default "meta").
 */
function inSlot<Row>(columns: readonly TableColumn<Row>[], slot: TableCardSlot): TableColumn<Row>[] {
  return columns.filter((column) => (column.card ?? "meta") === slot);
}

/** Props for {@link RowCard}. */
interface RowCardProps<Row> {
  /** The row. */
  readonly row: Row;
  /** Row key. */
  readonly rowKey: string;
  /** All columns. */
  readonly columns: readonly TableColumn<Row>[];
  /** Selection config. */
  readonly selection?: TableSelection<Row>;
  /** The end-of-row menu, shown at the foot of the card. */
  readonly rowActions?: TableRowActions<Row>;
}

/**
 * Renders the cells of the given columns one after another.
 *
 * @param columns - Columns to render.
 * @param row - The row.
 * @returns The cells' content.
 */
function cells<Row>(columns: readonly TableColumn<Row>[], row: Row): ReactNode[] {
  return columns.map((column) => <span key={column.id}>{column.cell(row)}</span>);
}

/**
 * Renders one row as a card: title and badge on top, the rest as label and value, then the note and actions.
 *
 * @param props - Row, key, columns and selection.
 * @returns The list item.
 */
function RowCard<Row>({
  row,
  rowKey,
  columns,
  selection,
  rowActions,
}: Readonly<RowCardProps<Row>>): ReactElement {
  const notes = inSlot(columns, "note");
  const actions = inSlot(columns, "actions");
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4 shadow-card">
      <div className="flex items-center gap-3">
        {selection ? <SelectRowBox selection={selection} row={row} rowKey={rowKey} /> : null}
        <div className="min-w-0 flex-1 text-base font-semibold">{cells(inSlot(columns, "title"), row)}</div>
        <div className="shrink-0">{cells(inSlot(columns, "badge"), row)}</div>
      </div>
      <dl className="flex flex-col gap-1">
        {inSlot(columns, "meta").map((column) => (
          <div key={column.id} className="flex items-baseline justify-between gap-3">
            <dt className="text-sm text-muted">{column.header}</dt>
            <dd className="text-base">{column.cell(row)}</dd>
          </div>
        ))}
      </dl>
      {notes.length > 0 ? <div className="text-sm text-muted">{cells(notes, row)}</div> : null}
      {actions.length > 0 || rowActions ? (
        <div className="flex justify-end">
          {cells(actions, row)}
          {rowActions?.render(row)}
        </div>
      ) : null}
    </li>
  );
}

/** Props for {@link TableCards}. */
interface TableCardsProps<Row> {
  /** The groups. */
  readonly groups: readonly RowGroup<Row>[];
  /** The columns. */
  readonly columns: readonly TableColumn<Row>[];
  /** Row key. */
  readonly getRowKey: (row: Row) => string;
  /** Selection config. */
  readonly selection?: TableSelection<Row>;
  /** The end-of-row menu. */
  readonly rowActions?: TableRowActions<Row>;
  /** Classes that show the list only on a narrow container. */
  readonly className: string;
}

/**
 * Renders the card list of every group (cards carry no ids or test ids, so the table copy stays unique).
 *
 * @param props - Groups, columns, key function and selection.
 * @returns The lists.
 */
export function TableCards<Row>({
  groups,
  columns,
  getRowKey,
  selection,
  rowActions,
  className,
}: Readonly<TableCardsProps<Row>>): ReactElement {
  return (
    <div className={className}>
      {groups.map((group) => (
        <section key={group.id} className="flex flex-col gap-3">
          {group.header === undefined ? null : (
            <h3 className="text-sm font-semibold text-muted">{group.header}</h3>
          )}
          <ul className="flex flex-col gap-3">
            {group.rows.map((row) => (
              <RowCard
                key={getRowKey(row)}
                row={row}
                rowKey={getRowKey(row)}
                columns={columns}
                selection={selection}
                rowActions={rowActions}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
