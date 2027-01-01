/** Body of {@link Table}: one `tbody` per group, rows with hover tint and optional checkboxes. */
import type { ReactElement } from "react";
import { cx } from "./styles";
import { SelectRowBox } from "./table-selection";
import { alignClass } from "./table-head";
import type { TableColumn, TableProps, TableRowActions, TableSelection } from "./table-types";

/** A run of rows shown in one `tbody` (the header is empty for plain rows). */
export interface RowGroup<Row> {
  /** Unique id. */
  readonly id: string;
  /** Title row content, if the group has one. */
  readonly header?: ReactElement | string | number;
  /** The rows. */
  readonly rows: readonly Row[];
}

/**
 * Normalises `rows` or `groups` into groups.
 *
 * @param props - Table props with exactly one of `rows` or `groups`.
 * @returns The groups to draw (a single header-less group for plain rows).
 */
export function toGroups<Row>(props: Pick<TableProps<Row>, "rows" | "groups">): readonly RowGroup<Row>[] {
  if (props.groups) return props.groups as readonly RowGroup<Row>[];
  return [{ id: "rows", rows: props.rows ?? [] }];
}

/** Props for {@link TableBody}. */
interface TableBodyProps<Row> {
  /** The groups. */
  readonly groups: readonly RowGroup<Row>[];
  /** The columns. */
  readonly columns: readonly TableColumn<Row>[];
  /** Row key. */
  readonly getRowKey: (row: Row) => string;
  /** Selection config. */
  readonly selection?: TableSelection<Row>;
  /** Extra row attributes. */
  readonly rowProps?: (row: Row) => { "data-testid"?: string; "data-voided"?: true };
  /** The end-of-row menu. */
  readonly rowActions?: TableRowActions<Row>;
}

/**
 * Renders one cell: `th scope="row"` for a row header, `td` otherwise.
 *
 * @param props - The column and its rendered content.
 * @returns The cell.
 */
function Cell<Row>({ column, row }: Readonly<{ column: TableColumn<Row>; row: Row }>): ReactElement {
  const className = cx(
    "px-4 py-2 text-base",
    alignClass(column),
    column.sticky && "sticky start-0 z-10 bg-surface",
    column.highlight && "bg-primary-soft/40",
  );
  const content = column.cell(row);
  if (column.rowHeader) {
    return (
      <th scope="row" className={cx(className, "font-semibold")}>
        {content}
      </th>
    );
  }
  return <td className={className}>{content}</td>;
}

/**
 * Renders the `tbody` elements.
 *
 * @param props - Groups, columns, key function, selection and row props.
 * @returns A list of tbody elements.
 */
export function TableBody<Row>({
  groups,
  columns,
  getRowKey,
  selection,
  rowProps,
  rowActions,
}: Readonly<TableBodyProps<Row>>): ReactElement {
  const span = columns.length + (selection ? 1 : 0) + (rowActions ? 1 : 0);
  return (
    <>
      {groups.map((group) => (
        <tbody key={group.id}>
          {group.header === undefined ? null : (
            <tr>
              <th
                scope="rowgroup"
                colSpan={span}
                className="border-b border-line bg-background px-4 py-2 text-start text-sm font-semibold text-muted"
              >
                {group.header}
              </th>
            </tr>
          )}
          {group.rows.map((row) => {
            const key = getRowKey(row);
            const checked = selection?.selected.has(key) === true;
            return (
              <tr
                key={key}
                {...rowProps?.(row)}
                className={cx(
                  "h-16 border-b border-line last:border-b-0 table-compact:h-12",
                  checked ? "bg-primary-soft" : "hover:bg-primary-soft/40",
                )}
              >
                {selection ? (
                  <td className="w-11 px-4">
                    <SelectRowBox selection={selection} row={row} rowKey={key} />
                  </td>
                ) : null}
                {columns.map((column) => (
                  <Cell key={column.id} column={column} row={row} />
                ))}
                {rowActions ? <td className="w-12 px-2 text-end">{rowActions.render(row)}</td> : null}
              </tr>
            );
          })}
        </tbody>
      ))}
    </>
  );
}
