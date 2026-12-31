/** The "piece" card of an order page: garment type, fabric, lining, due date and the notes. */
import type { Order } from "@tafsila/schemas";
import { Button, Card } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { formatDueDate } from "../model/order-view";

/**
 * One labelled value of the card.
 *
 * @param props - The label and the value.
 * @param props.label - Caption.
 * @param props.value - Text.
 * @returns The pair.
 */
function Fact({ label, value }: Readonly<{ label: string; value: string }>): ReactElement {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold text-text">{value}</dd>
    </div>
  );
}

/**
 * Shows what the piece is.
 *
 * @param props - The order.
 * @param props.order - The order.
 * @param props.onEdit - Opens the edit dialog (the link beside the title).
 * @returns The card.
 */
export function OrderPieceCard({
  order,
  onEdit,
}: Readonly<{ order: Order; onEdit: () => void }>): ReactElement {
  const t = useTranslations("orders.detail");
  const locale = useLocale();
  const dash = t("noDue");
  return (
    <Card
      title={
        <span className="flex items-center justify-between gap-2">
          {t("piece")}
          <Button variant="text" className="px-2 text-sm" onClick={onEdit}>
            {t("edit")}
          </Button>
        </span>
      }
    >
      <dl className="grid gap-4 text-sm sm:grid-cols-4">
        <Fact label={t("garment")} value={order.garmentType ?? order.title} />
        <Fact label={t("fabric")} value={order.fabricNote ?? dash} />
        <Fact label={t("lining")} value={order.liningNote ?? dash} />
        <Fact
          label={t("dueDate")}
          value={order.dueDate === null ? dash : formatDueDate(order.dueDate, locale)}
        />
      </dl>
      {order.notes ? (
        <p className="rounded-md bg-surface-hover p-3 text-sm text-text">
          {t("notes")}: {order.notes}
        </p>
      ) : null}
    </Card>
  );
}
