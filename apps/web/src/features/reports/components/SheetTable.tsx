/** A plain table for the report sheet: a heading row that repeats on every printed page and rows that are never split. */
import type { TableColumn } from "@tafsila/ui";
import type { ReactElement, ReactNode } from "react";

/** Props for {@link SheetTable}. */
interface SheetTableProps<Row> {
  /** Heading above the table. */
  readonly title: ReactNode;
  /** The columns, in order. */
  readonly columns: readonly TableColumn<Row>[];
  /** The rows. */
  readonly rows: readonly Row[];
  /** Stable key of a row. */
  readonly getRowKey: (row: Row) => string;
  /** Test id of the section. */
  readonly testId: string;
}

/**
 * Renders a titled table of the sheet.
 *
 * @param props - Title, columns and rows.
 * @returns The section.
 */
export function SheetTable<Row>({
  title,
  columns,
  rows,
  getRowKey,
  testId,
}: Readonly<SheetTableProps<Row>>): ReactElement {
  return (
    <section className="flex flex-col gap-2" data-testid={testId}>
      <h2 className="text-lg font-bold text-text">{title}</h2>
      <div className="overflow-x-auto print:overflow-visible">
<table className="text-sm text-text">
        <thead>
          <tr className="border-b border-text">
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={`py-2 ps-3 font-semibold text-muted ${column.numeric ? "whitespace-nowrap text-end" : "text-start"}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)} className="border-b border-line">
              {columns.map((column) => (
                <td key={column.id} className={`py-2 ps-3 ${column.numeric ? "whitespace-nowrap text-end" : "text-start"}`}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
</div>
    </section>
  );
}
