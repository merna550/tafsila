/** Table: the one shared data table (white box, light header band, hairline rows, optional sort, selection, cards on narrow containers). */
import type { ReactElement } from "react";
import { cx } from "./styles";
import { TableBody, toGroups } from "./table-body";
import { TableCards } from "./table-cards";
import { TableHead } from "./table-head";
import { SelectionBar } from "./table-selection";
import type { TableLook, TableProps } from "./table-types";

export type {
  SortDirection,
  TableCardSlot,
  TableColumn,
  TableGroup,
  TableLook,
  TableProps,
  TableSelection,
  TableSort,
} from "./table-types";

/** Classes of the box around the table, per look. */
const BOX_CLASSES: Record<TableLook, string> = {
  card: "relative overflow-x-auto rounded-lg border border-line bg-surface shadow-card",
  plain: "relative overflow-x-auto",
  print: "",
  hidden: "sr-only",
};

/**
 * Renders a semantic table (real `table`, `th scope`, `aria-sort`) inside the look chosen by `look`.
 *
 * @param props - Columns, rows or groups, row key, caption and the optional sort, selection, density and footer.
 * @returns The table, its card form when `narrow="cards"`, the footer and the bulk bar.
 * @example
 * <Table caption={t("clients.title")} columns={columns} rows={rows} getRowKey={(r) => r.id} />
 */
export function Table<Row>(props: Readonly<TableProps<Row>>): ReactElement {
  const { columns, getRowKey, caption, captionVisible, className, selection } = props;
  const { look = "card", narrow = "scroll", density = "comfortable", sort, footer, rowProps } = props;
  const groups = toGroups(props);
  const cards = narrow === "cards";
  const selectable = groups
    .flatMap((group) => group.rows)
    .filter((row) => selection?.isDisabled?.(row) !== true)
    .map(getRowKey);
  return (
    <div data-density={density} className={cx("w-full", cards && "@container", className)}>
      <div className={cx(BOX_CLASSES[look], cards && look !== "hidden" && "hidden @xl:block")}>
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
          />
          <TableBody
            groups={groups}
            columns={columns}
            getRowKey={getRowKey}
            selection={selection}
            rowProps={rowProps}
          />
        </table>
      </div>
      {cards ? (
        <TableCards
          groups={groups}
          columns={columns}
          getRowKey={getRowKey}
          selection={selection}
          className="@xl:hidden"
        />
      ) : null}
      {footer}
      {selection ? <SelectionBar selection={selection} /> : null}
    </div>
  );
}
