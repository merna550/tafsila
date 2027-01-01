/** The stock items as the shared table (name and kind, width, remaining, cost, place, actions) with sortable columns; cards on a narrow container. */
import type { StockItem } from "@tafsila/schemas";
import { ActionMenu, Button, Table, useTableSort, type TableColumn } from "@tafsila/ui";
import { isLowStock, stockItemLabel } from "@tafsila/utils";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { useMoney } from "@/entities/order";
import { useTableDensity } from "@/shared/data-table";
import { useDirection } from "@/shared/i18n";
import { useQuantityText } from "../model/quantity-text";
import { remainingSortValue } from "../model/stock-sort";

/** What a row's buttons ask for. */
export type StockAction = "purchase" | "use" | "adjust" | "archive";

/** Props for {@link StockTable}. */
interface StockTableProps {
  /** Items to show. */
  readonly items: readonly StockItem[];
  /** Search and filters, inside the card above the header band. */
  readonly toolbar?: ReactNode;
  /** Shown in the card instead of the rows when none match. */
  readonly empty?: ReactNode;
  /** Called when a row button is pressed. */
  readonly onAction: (action: StockAction, item: StockItem) => void;
}

/** The actions behind the menu; "purchase", the most used, stays a button. */
const MENU_ACTIONS = ["use", "adjust", "archive"] as const;

/**
 * The colour swatch: a rounded tile with the first letter of the colour (or of the name), tinted by the brand.
 *
 * @param props - The item.
 * @returns The tile.
 */
function Swatch({ item }: Readonly<{ item: StockItem }>): ReactElement {
  return (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-md border table-compact:size-8 border-line bg-primary-soft text-base font-semibold text-primary"
    >
      {(item.colour ?? item.name).slice(0, 1)}
    </span>
  );
}

/**
 * Swatch, name with colour, and the kind under it.
 *
 * @param props - The item.
 * @returns The cell.
 */
function NameCell({ item }: Readonly<{ item: StockItem }>): ReactElement {
  const t = useTranslations("stock.kinds");
  return (
    <span className="flex items-center gap-3">
      <Swatch item={item} />
      <span className="flex min-w-0 flex-col">
        <strong className="truncate text-base font-semibold text-text">{stockItemLabel(item)}</strong>
        <span className="truncate text-sm font-normal text-muted table-compact:@xl:hidden">
          {t(`${item.kind}One`)}
        </span>
      </span>
    </span>
  );
}

/**
 * What is left, in red when the item is low.
 *
 * @param props - The item.
 * @returns The cell.
 */
function RemainingCell({ item }: Readonly<{ item: StockItem }>): ReactElement {
  const quantity = useQuantityText();
  const low = isLowStock(item);
  return (
    <strong
      className={low ? "whitespace-nowrap font-bold text-danger" : "whitespace-nowrap font-bold text-text"}
      data-low={low ? "true" : undefined}
    >
      {quantity(item)}
    </strong>
  );
}

/**
 * The row actions: the common one (purchase) as a button, the rest (use on an order, adjust, hide) in a menu.
 *
 * @param props - The item and the handler.
 * @returns The button and the menu.
 */
function RowActions({
  item,
  onAction,
}: Readonly<{ item: StockItem } & Pick<StockTableProps, "onAction">>): ReactElement {
  const t = useTranslations("stock.actions");
  const dir = useDirection();
  const name = stockItemLabel(item);
  return (
    <span className="flex items-center justify-end">
      <Button
        variant="text"
        className="px-2 whitespace-nowrap"
        onClick={() => onAction("purchase", item)}
        aria-label={t("purchaseFor", { name })}
      >
        {t("purchase")}
      </Button>
      <ActionMenu
        dir={dir}
        label={t("moreFor", { name })}
        items={MENU_ACTIONS.map((action) => ({
          key: action,
          label: t(action),
          ariaLabel: t(`${action}For`, { name }),
          onSelect: () => onAction(action, item),
          tone: action === "archive" ? ("danger" as const) : undefined,
        }))}
      />
    </span>
  );
}

/**
 * Builds the table columns.
 *
 * @param onAction - Row button handler.
 * @returns The columns.
 */
function useColumns(onAction: StockTableProps["onAction"]): TableColumn<StockItem>[] {
  const t = useTranslations("stock.table");
  const money = useMoney();
  return [
    {
      id: "item",
      header: t("item"),
      rowHeader: true,
      card: "title",
      sortValue: (item) => stockItemLabel(item),
      cell: (item) => <NameCell item={item} />,
    },
    {
      id: "width",
      header: t("width"),
      cell: (item) =>
        item.widthCm === null ? (
          "—"
        ) : (
          <span className="whitespace-nowrap">{t("widthValue", { width: item.widthCm })}</span>
        ),
    },
    {
      id: "remaining",
      header: t("remaining"),
      card: "badge",
      sortValue: remainingSortValue,
      cell: (item) => <RemainingCell item={item} />,
    },
    {
      id: "cost",
      header: t("cost"),
      sortValue: (item) => item.costPiastres,
      cell: (item) => (item.costPiastres === null ? "—" : money(item.costPiastres)),
    },
    { id: "location", header: t("location"), cell: (item) => item.location ?? "—" },
    {
      id: "actions",
      header: <span className="sr-only">{t("actions")}</span>,
      card: "actions",
      cell: (item) => <RowActions item={item} onAction={onAction} />,
    },
  ];
}

/**
 * The stock items as a sortable table; each row becomes a card on a narrow container.
 *
 * @param props - The items, the toolbar and the row handler.
 * @returns The table.
 */
export function StockTable({ items, toolbar, empty, onAction }: Readonly<StockTableProps>): ReactElement {
  const t = useTranslations("stock.table");
  const locale = useLocale();
  const columns = useColumns(onAction);
  const { sort, sortedRows } = useTableSort(columns, items, locale);
  const [density] = useTableDensity();
  return (
    <Table
      columns={columns}
      rows={sortedRows}
      getRowKey={(item) => item.id}
      caption={t("caption")}
      narrow="cards"
      density={density}
      sort={sort}
      toolbar={toolbar}
      empty={empty}
    />
  );
}
