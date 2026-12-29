/** The "fabric from stock" card of an order page: what was used on this order and a button to use more. */
import { stockItemLabel } from "@tafsila/utils";
import type { OrderStockUse } from "@tafsila/schemas";
import { Button, Card, PlusIcon, Table, type TableColumn } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link OrderStockCard}. */
interface OrderStockCardProps {
  /** The uses, newest first; one entry per movement. */
  readonly uses: readonly OrderStockUse[];
  /** True while they load. */
  readonly loading: boolean;
  /** Text of one use's quantity ("1.4 m"), built by the screen from the shared stock formatter. */
  readonly quantityText: (use: OrderStockUse) => string;
  /** Opens the "use from stock" dialog. */
  readonly onUse: () => void;
}

/**
 * Builds the columns: the item, the quantity used and the day.
 *
 * @param quantityText - Builds the quantity text of a use.
 * @returns The columns.
 */
function useColumns(quantityText: (use: OrderStockUse) => string): TableColumn<OrderStockUse>[] {
  const t = useTranslations("orders.stock");
  const locale = useLocale();
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  return [
    {
      id: "item",
      header: t("columns.item"),
      rowHeader: true,
      card: "title",
      cell: (use) => (
        <span className="font-semibold">
          {stockItemLabel({ name: use.itemName, colour: use.itemColour })}
        </span>
      ),
    },
    {
      id: "quantity",
      header: t("columns.quantity"),
      numeric: true,
      cell: (use) => <strong className="text-text">{quantityText(use)}</strong>,
    },
    { id: "date", header: t("columns.date"), cell: (use) => date.format(new Date(use.at)) },
  ];
}

/**
 * Renders the card.
 *
 * @param props - The uses and the button handler.
 * @returns The card.
 */
export function OrderStockCard({
  uses,
  loading,
  quantityText,
  onUse,
}: Readonly<OrderStockCardProps>): ReactElement {
  const t = useTranslations("orders.stock");
  const columns = useColumns(quantityText);
  return (
    <Card
      title={t("title")}
      footer={
        <Button variant="secondary" onClick={onUse}>
          <PlusIcon className="size-5" aria-hidden="true" />
          {t("use")}
        </Button>
      }
      data-testid="order-stock-card"
    >
      {uses.length === 0 ? (
        <p className="text-muted">{loading ? t("loading") : t("empty")}</p>
      ) : (
        <Table
          columns={columns}
          rows={uses}
          getRowKey={(use) => use.id}
          caption={t("caption")}
          look="plain"
          narrow="cards"
        />
      )}
    </Card>
  );
}
