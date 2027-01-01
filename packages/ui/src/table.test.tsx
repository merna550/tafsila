import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Table, type TableColumn, type TableProps, type TableSelection } from "./table";
import { headerState, toggleAll, toggleKey } from "./table-selection";
import { TablePagination, pageRange, pageWindow } from "./table-pagination";

interface Row {
  readonly id: string;
  readonly name: string;
  readonly amount: number;
}

const ROWS: Row[] = [
  { id: "1", name: "Salma", amount: 120 },
  { id: "2", name: "Huda", amount: 250 },
  { id: "3", name: "Amal", amount: 1800 },
];

const COLUMNS: TableColumn<Row>[] = [
  {
    id: "name",
    header: "Name",
    rowHeader: true,
    card: "title",
    cell: (row) => row.name,
    sortValue: (row) => row.name,
  },
  {
    id: "amount",
    header: "Amount",
    numeric: true,
    sortValue: (row) => row.amount,
    cell: (row) => row.amount,
  },
  { id: "hidden", header: "Secret", card: "hidden", cell: () => "x" },
];

/**
 * Renders a table with the given props over the fixture.
 *
 * @param extra - Props to add or override.
 * @returns The static markup.
 */
function render(extra: Partial<Omit<TableProps<Row>, "rows" | "groups">> = {}): string {
  return renderToStaticMarkup(
    <Table
      caption="Clients"
      columns={COLUMNS}
      rows={ROWS.slice(0, 2)}
      getRowKey={(row) => row.id}
      {...extra}
    />,
  );
}

describe("Table frame", () => {
  it("puts the toolbar and the footer inside the card box, around the table", () => {
    const html = render({ toolbar: <i>TB</i>, footer: <i>FT</i> });
    expect(html.indexOf("TB")).toBeLessThan(html.indexOf("<table"));
    expect(html.indexOf("FT")).toBeGreaterThan(html.indexOf("</table>"));
    expect(html).toContain("border-b border-line px-4 py-3");
    expect(html).toContain("border-t border-line px-4 py-3");
  });

  it("shows `empty` under the toolbar instead of the table when there are no rows", () => {
    const html = renderToStaticMarkup(
      <Table
        caption="Clients"
        columns={COLUMNS}
        rows={[]}
        getRowKey={(row: Row) => row.id}
        toolbar={<i>TB</i>}
        empty={<i>NONE</i>}
        footer={<i>FT</i>}
      />,
    );
    expect(html).toContain("NONE");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("FT");
    expect(html.indexOf("TB")).toBeLessThan(html.indexOf("NONE"));
  });

  it("adds an end-of-row menu column with a hidden title, also on the card", () => {
    const html = render({
      narrow: "cards",
      rowActions: { label: "Actions", render: (row) => <b>menu-{row.id}</b> },
    });
    expect(html).toContain('<span class="sr-only">Actions</span>');
    expect(html.match(/menu-1/g)).toHaveLength(2);
  });
});

const SELECTION = (selected: string[], isDisabled?: (row: Row) => boolean): TableSelection<Row> => ({
  selected: new Set(selected),
  onChange: () => undefined,
  isDisabled,
  labels: {
    selectAll: "All",
    selectRow: (row) => `Select ${row.name}`,
    selectedCount: (n) => `${n} chosen`,
    clear: "Clear",
  },
});

describe("Table semantics", () => {
  it("renders column headers with scope=col and row headers with scope=row", () => {
    const html = render();
    expect(html.match(/scope="col"/g)).toHaveLength(3);
    expect(html.match(/<th scope="row"/g)).toHaveLength(2);
    expect(html).toContain('<caption class="sr-only">Clients</caption>');
  });

  it("marks only the sorted header with aria-sort and gives sortable headers a button", () => {
    const html = render({ sort: { columnId: "amount", direction: "desc", onChange: () => undefined } });
    expect(html.match(/aria-sort/g)).toHaveLength(1);
    expect(html).toContain('aria-sort="descending"');
    expect(html.match(/<button/g)).toHaveLength(2);
  });

  it("shows the caption when asked", () => {
    expect(render({ captionVisible: true })).not.toContain('class="sr-only"');
  });

  it("draws no list in scroll mode and a card per row in cards mode, without hidden columns", () => {
    expect(render()).not.toContain("<ul");
    expect(render()).not.toContain("@container");
    const html = render({ narrow: "cards" });
    expect(html.match(/<li/g)).toHaveLength(2);
    expect(html).toContain("@xl:hidden");
    expect(html.match(/Secret/g)).toHaveLength(1);
  });

  it("keeps row test ids on the table copy only", () => {
    const html = render({ narrow: "cards", rowProps: (row) => ({ "data-testid": `row-${row.id}` }) });
    expect(html.match(/data-testid="row-1"/g)).toHaveLength(1);
  });

  it("draws one tbody per group with a rowgroup header spanning every column", () => {
    const html = renderToStaticMarkup(
      <Table
        caption="Grid"
        columns={COLUMNS}
        getRowKey={(row) => row.id}
        groups={[
          { id: "a", header: "Tops", rows: ROWS.slice(0, 2) },
          { id: "b", header: "Skirts", rows: ROWS.slice(2) },
        ]}
      />,
    );
    expect(html.match(/<tbody/g)).toHaveLength(2);
    expect(html.match(/scope="rowgroup" colSpan="3"|scope="rowgroup" colspan="3"/g)).toHaveLength(2);
  });

  it("changes the box per look", () => {
    expect(render({ look: "hidden" })).toContain("sr-only");
    const print = render({ look: "print" });
    expect(print).not.toContain("shadow-card");
    expect(print).not.toContain("overflow-x-auto");
    expect(render({ density: "compact" })).toContain('data-density="compact"');
  });
});

describe("Table selection", () => {
  it("adds a named checkbox per row and the live region", () => {
    const html = render({ selection: SELECTION(["1"]) });
    expect(html).toContain('aria-label="Select Salma"');
    expect(html).toContain('aria-label="All"');
    expect(html).toContain('role="status"');
    expect(html).toContain("1 chosen");
    expect(html).toContain('data-testid="table-bulk-bar"');
  });

  it("shows no bulk bar when nothing is selected", () => {
    expect(render({ selection: SELECTION([]) })).not.toContain("table-bulk-bar");
  });

  it("computes the header state: none, mixed, all", () => {
    const keys = ["1", "2", "3"];
    expect(headerState(new Set(), keys)).toBe(false);
    expect(headerState(new Set(["1"]), keys)).toBe("indeterminate");
    expect(headerState(new Set(keys), keys)).toBe(true);
  });

  it("select all leaves disabled rows out and toggles single keys", () => {
    const selectable = ROWS.filter((row) => row.id !== "2").map((row) => row.id);
    expect([...toggleAll(new Set(), selectable, true)]).toEqual(["1", "3"]);
    expect([...toggleAll(new Set(["1", "3", "2"]), selectable, false)]).toEqual(["2"]);
    expect([...toggleKey(new Set(["1"]), "2", true)]).toEqual(["1", "2"]);
    expect([...toggleKey(new Set(["1"]), "1", false)]).toEqual([]);
  });
});

describe("TablePagination", () => {
  const labels = {
    range: (from: number, to: number, total: number) => `${from}-${to} of ${total}`,
    previous: "Previous",
    next: "Next",
    page: (page: number) => `Page ${page}`,
    navigation: "Pages",
  };

  it("computes the window of page 2 of 24 rows at 20 per page", () => {
    expect(pageRange(2, 20, 24)).toEqual({ page: 2, pages: 2, from: 21, to: 24 });
    expect(pageRange(9, 20, 24).page).toBe(2);
    expect(pageRange(1, 20, 0)).toEqual({ page: 1, pages: 1, from: 0, to: 0 });
  });

  it("shows the range and disables next on the last page", () => {
    const html = renderToStaticMarkup(
      <TablePagination page={2} pageSize={20} total={24} onPageChange={() => undefined} labels={labels} />,
    );
    expect(html).toContain("21-24 of 24");
    expect(html).toContain('aria-current="page"');
    expect(html).toMatch(/disabled=""[^>]*>Next<|<button[^>]*disabled[^>]*>Next</);
  });

  it("windows a long list of pages with gaps", () => {
    expect(pageWindow(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageWindow(5, 20)).toEqual([1, null, 4, 5, 6, null, 20]);
    expect(pageWindow(2, 20)).toEqual([1, 2, 3, null, 20]);
  });

  it("renders nothing for no rows and only the count for one page", () => {
    const none = (total: number): string =>
      renderToStaticMarkup(
        <TablePagination
          page={1}
          pageSize={20}
          total={total}
          onPageChange={() => undefined}
          labels={labels}
        />,
      );
    expect(none(0)).toBe("");
    expect(none(20)).toContain("1-20 of 20");
    expect(none(20)).not.toContain("Next");
  });
});
