/** Table: the one shared data table (white box, light header band, hairline rows, optional sort, selection, cards on narrow containers). */
import type { ReactElement, ReactNode } from "react";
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
  TableRowActions,
  TableSelection,
  TableSort,
} from "./table-types";

/** Classes of the box around the table, per look. */
const BOX_CLASSES: Record<TableLook, string> = {
  card: "overflow-hidden rounded-lg border border-line bg-surface shadow-card",
  plain: "",
  print: "",
  hidden: "sr-only",
};

/** The same box, drawn only on a wide container (the cards of a narrow one stand alone). */
const WIDE_BOX_CLASSES =
  "@xl:overflow-hidden @xl:rounded-lg @xl:border @xl:border-line @xl:bg-surface @xl:shadow-card";

/** Padding and dividers of the toolbar and footer strips inside the card box. */
const STRIP = {
  toolbar: {
    always: "border-b border-line px-4 py-3",
    wide: "pb-3 @xl:border-b @xl:border-line @xl:px-4 @xl:py-3",
  },
  footer: {
    always: "border-t border-line px-4 py-3",
    wide: "pt-3 @xl:border-t @xl:border-line @xl:px-4 @xl:py-3",
  },
};

/** Props for {@link Strip}. */
interface StripProps {
  /** Which strip it is. */
  readonly kind: keyof typeof STRIP;
  /** Its content; nothing is drawn when empty. */
  readonly content: ReactNode;
  /** True when the table is boxed in the card look. */
  readonly boxed: boolean;
  /** True when rows become cards on a narrow container. */
  readonly cards: boolean;
}

/**
 * Draws the toolbar or the footer: a padded band with a hairline inside the card box, a plain block outside it.
 *
 * @param props - The kind, content and look.
 * @returns The strip, or null without content.
 */
function Strip({ kind, content, boxed, cards }: Readonly<StripProps>): ReactElement | null {
  if (content === undefined || content === null || content === false) return null;
  if (!boxed) return <div className={kind === "footer" ? "mt-4" : "mb-4"}>{content}</div>;
  return <div className={cards ? STRIP[kind].wide : STRIP[kind].always}>{content}</div>;
}

/**
 * Classes of the scrolling wrapper around the `table`.
 *
 * @param look - The table look.
 * @param cards - True when rows become cards on a narrow container.
 * @returns The class list.
 */
function scrollClasses(look: TableLook, cards: boolean): string {
  return cx(
    "relative",
    look !== "print" && "overflow-x-auto",
    cards && look !== "hidden" && "hidden @xl:block",
  );
}

/**
 * Classes of the box around the table.
 *
 * @param look - The table look.
 * @param cards - True when rows become cards on a narrow container.
 * @returns The class list.
 */
function boxClasses(look: TableLook, cards: boolean): string {
  return look === "card" && cards ? WIDE_BOX_CLASSES : BOX_CLASSES[look];
}

/**
 * Keys of the rows that "select all" covers.
 *
 * @param groups - The row groups.
 * @param getRowKey - Row key function.
 * @param selection - The selection config, if any.
 * @returns The keys of rows that can be selected.
 */
function selectableKeys<Row>(
  groups: readonly { readonly rows: readonly Row[] }[],
  getRowKey: (row: Row) => string,
  selection: TableProps<Row>["selection"],
): string[] {
  return groups
    .flatMap((group) => group.rows)
    .filter((row) => selection?.isDisabled?.(row) !== true)
    .map(getRowKey);
}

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
  const { toolbar, rowActions } = props;
  const groups = toGroups(props);
  const cards = narrow === "cards";
  const boxed = look === "card";
  const selectable = selectableKeys(groups, getRowKey, selection);
  return (
    <div data-density={density} className={cx("w-full", cards && "@container", className)}>
      <div className={boxClasses(look, cards)}>
        <Strip kind="toolbar" content={toolbar} boxed={boxed} cards={cards} />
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
              band={boxed}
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
        <Strip kind="footer" content={footer} boxed={boxed} cards={cards} />
      </div>
      {selection ? <SelectionBar selection={selection} /> : null}
    </div>
  );
}
