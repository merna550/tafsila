/** The rows of {@link Table}: the scrolling `table` on a wide container and the card list on a narrow one. */
import type { ReactElement } from "react";
import { cx } from "./styles";
import { TableBody, type RowGroup } from "./table-body";
import { TableCards } from "./table-cards";
import { TableHead } from "./table-head";
import type { TableLook, TableProps } from "./table-types";

/** Props for {@link TableGrid}: the table's own props, with the row groups and selectable keys worked out. */
type TableGridProps<Row> = Omit<TableProps<Row>, "rows" | "groups"> & {
  /** The row groups to draw. */
  readonly groups: readonly RowGroup<Row>[];
  /** Keys of rows "select all" covers. */
  readonly selectable: readonly string[];
};

/**
 * Classes of the scrolling wrapper around the `table` (only the card and plain looks scroll sideways).
 *
 * @param look - The table look.
 * @param cards - True when rows become cards on a narrow container.
 * @returns The class list.
 */
function scrollClasses(look: TableLook, cards: boolean): string {
  const scrolls = look === "card" || look === "plain";
  return cx(scrolls && "relative overflow-x-auto", cards && look !== "hidden" && "hidden @xl:block");
}

/**
 * Renders the table and, for `narrow="cards"`, the card list that replaces it on a narrow container.
 *
 * @param props - The table props plus the groups and the selectable keys.
 * @returns The table and the cards.
 */
export function TableGrid<Row>(props: Readonly<TableGridProps<Row>>): ReactElement {
  const { columns, groups, getRowKey, caption, captionVisible, selection, selectable } = props;
  const { look = "card", narrow = "scroll", sort, rowProps, rowActions } = props;
  const cards = narrow === "cards";
  return (
    <>
      <div className={scrollClasses(look, cards)}>
        <table className="w-full border-collapse text-base text-text">
          <caption className={captionVisible ? "px-4 py-3 text-start text-base font-semibold" : "sr-only"}>
            {caption}
          </caption>
          <TableHead
            columns={columns}
            sort={sort}
            selection={selection}
            selectable={selectable}
            band={look === "card"}
            actionsLabel={rowActions?.label}
          />
          <TableBody
            groups={groups}
            columns={columns}
            getRowKey={getRowKey}
            selection={selection}
            rowProps={rowProps}
            rowActions={rowActions}
          />
        </table>
      </div>
      {cards ? (
        <TableCards
          groups={groups}
          columns={columns}
          getRowKey={getRowKey}
          selection={selection}
          rowActions={rowActions}
          className="@xl:hidden"
        />
      ) : null}
    </>
  );
}
