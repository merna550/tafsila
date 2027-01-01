import { useState, type ReactElement } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Avatar } from "./avatar";
import { Badge } from "./badge";
import { Button } from "./button";
import { Input } from "./input";
import { sampleFor, type SampleText } from "./sample-text";
import { Table, type TableColumn, type TableProps } from "./table";
import { TablePagination } from "./table-pagination";
import { useTableSort } from "./use-table-sort";

const meta: Meta = { title: "Display/Table" };
export default meta;
type Story = StoryObj;

/** Sample amounts, one per row. */
const AMOUNTS = ["120", "250", "1800"].map(Number);

/** One sample row. */
interface Row {
  readonly id: string;
  readonly name: string;
  readonly amount: number;
}

/**
 * Builds the sample rows from the localized option labels.
 *
 * @param text - Sample strings.
 * @returns Three rows.
 */
function rowsFor(text: SampleText): Row[] {
  return AMOUNTS.map((amount, index) => ({
    id: String(index),
    name: text.options[index] ?? "",
    amount,
  }));
}

/**
 * Builds the sample columns: name with avatar and sub-line, state chip, sortable amount.
 *
 * @param text - Sample strings.
 * @returns The columns.
 */
function columnsFor(text: SampleText): TableColumn<Row>[] {
  return [
    {
      id: "name",
      header: text.columns[0],
      rowHeader: true,
      card: "title",
      sortValue: (row) => row.name,
      cell: (row) => (
        <span className="flex items-center gap-3">
          <Avatar alt="" initials={text.initials} className="size-10 table-compact:size-8" />
          <span className="flex flex-col">
            <span>{row.name}</span>
            <span className="text-sm font-normal text-muted table-compact:hidden">{text.hint}</span>
          </span>
        </span>
      ),
    },
    {
      id: "status",
      header: text.status,
      card: "badge",
      cell: () => <Badge tone="success">{text.status}</Badge>,
    },
    {
      id: "amount",
      header: text.columns[1],
      numeric: true,
      sortValue: (row) => row.amount,
      cell: (row) => row.amount,
    },
  ];
}

/** Props for {@link Playground}. */
interface PlaygroundProps {
  /** Sample strings. */
  readonly text: SampleText;
  /** Extra table props. */
  readonly extra?: Partial<Omit<TableProps<Row>, "rows" | "groups">>;
  /** Starts with the first row selected. */
  readonly selected?: boolean;
}

/**
 * Renders a table with live sort and optional selection so a story can show their states.
 *
 * @param props - Text, extra props and the initial selection.
 * @returns The table.
 */
function Playground({ text, extra, selected }: Readonly<PlaygroundProps>): ReactElement {
  const columns = columnsFor(text);
  const { sort, sortedRows } = useTableSort(columns, rowsFor(text), "ar");
  const [keys, setKeys] = useState<ReadonlySet<string>>(new Set(selected ? ["0"] : []));
  return (
    <Table
      caption={text.title}
      columns={columns}
      rows={sortedRows}
      getRowKey={(row) => row.id}
      sort={sort}
      selection={
        selected
          ? {
              selected: keys,
              onChange: setKeys,
              labels: {
                selectAll: text.title,
                selectRow: (row) => row.name,
                selectedCount: (count) => `${count} ${text.title}`,
                clear: text.close,
              },
              actions: <Button variant="secondary">{text.send}</Button>,
            }
          : undefined
      }
      {...extra}
    />
  );
}

export const Default: Story = {
  name: "Default",
  render: (_, context) => <Playground text={sampleFor(context)} />,
};

export const Selected: Story = {
  name: "Selected",
  render: (_, context) => <Playground text={sampleFor(context)} selected />,
};

export const Compact: Story = {
  name: "Compact",
  render: (_, context) => <Playground text={sampleFor(context)} extra={{ density: "compact" }} />,
};

export const Cards: Story = {
  name: "Cards",
  render: (_, context) => <Playground text={sampleFor(context)} extra={{ narrow: "cards" }} />,
};

export const Groups: Story = {
  name: "Groups",
  render: (_, context) => {
    const text = sampleFor(context);
    const rows = rowsFor(text);
    return (
      <Table
        caption={text.title}
        columns={columnsFor(text)}
        getRowKey={(row) => row.id}
        groups={[
          { id: "a", header: text.tabs[0], rows: rows.slice(0, 2) },
          { id: "b", header: text.tabs[1], rows: rows.slice(2) },
        ]}
      />
    );
  },
};

export const Plain: Story = {
  name: "Plain",
  render: (_, context) => (
    <Playground text={sampleFor(context)} extra={{ look: "plain", captionVisible: true }} />
  ),
};

export const WithPagination: Story = {
  name: "With pagination",
  render: (_, context) => {
    const text = sampleFor(context);
    return (
      <Playground
        text={text}
        extra={{
          footer: (
            <TablePagination
              page={2}
              pageSize={2}
              total={3}
              onPageChange={() => undefined}
              labels={{
                range: (from, to, total) => `${from}-${to} / ${total}`,
                previous: text.close,
                next: text.send,
                page: (page) => String(page),
                navigation: text.navigation,
              }}
            />
          ),
        }}
      />
    );
  },
};

export const WithToolbarAndMenu: Story = {
  name: "Toolbar, footer and row menu",
  render: (_, context) => {
    const text = sampleFor(context);
    return (
      <Playground
        text={text}
        extra={{
          toolbar: <Input aria-label={text.title} placeholder={text.title} className="max-w-xs" />,
          footer: <p className="text-sm text-muted">{text.title}</p>,
          rowActions: { label: text.close, render: () => <span aria-hidden="true">···</span> },
        }}
      />
    );
  },
};
