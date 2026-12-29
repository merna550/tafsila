/** A titled table for the report sheet, in the shared Table print look: the heading repeats on every printed page and rows are never split. */
import { Table, type TableColumn } from "@tafsila/ui";
import type { ReactElement } from "react";

/** Props for {@link SheetTable}. */
interface SheetTableProps<Row> {
  /** Heading above the table. */
  readonly title: string;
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
      <Table
        look="print"
        caption={title}
        columns={columns}
        rows={rows}
        getRowKey={getRowKey}
      />
    </section>
  );
}
