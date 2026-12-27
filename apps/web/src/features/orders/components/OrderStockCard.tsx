/** The "fabric from stock" card of an order page: what was used on this order and a button to use more. */
import { stockItemLabel } from "@tafsila/utils";
import type { OrderStockUse } from "@tafsila/schemas";
import { Button, Card, PlusIcon } from "@tafsila/ui";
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
  const locale = useLocale();
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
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
        <ul className="divide-y divide-line">
          {uses.map((use) => (
            <li key={use.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 truncate font-semibold">
                {stockItemLabel({ name: use.itemName, colour: use.itemColour })}
              </span>
              <span className="shrink-0 text-sm text-muted">
                <strong className="text-text">{quantityText(use)}</strong> · {date.format(new Date(use.at))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
