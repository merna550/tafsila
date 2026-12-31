"use client";
/** The stock parts that live next to orders and need both features: the "fabric from stock" card of an order, and the /stock screen with the order picker filled (the stock feature must not import orders). */
import type { Order } from "@tafsila/schemas";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import {
  MovementDialog,
  StockScreen,
  useOrderStockUses,
  useQuantityText,
  useStockItems,
  type StockOrderOption,
} from "@/features/stock";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { OrderStockCard } from "./components/OrderStockCard";
import { useOrders } from "./hooks/use-orders";

/**
 * Describes an order for a picker: "#12 · Evening dress · Mona".
 *
 * @param order - The order.
 * @param number - Text for the number ("#12").
 * @returns The option.
 */
function toOption(order: Order, number: string): StockOrderOption {
  return {
    id: order.id,
    label: `${number} · ${order.title} · ${order.clientName}`,
    number,
    title: order.title,
    client: order.clientName,
  };
}

/**
 * The /stock screen with the caller's orders to pick from.
 *
 * @returns The screen.
 */
export function StockWithOrders(): ReactElement {
  const t = useTranslations("orders.card");
  const orders = useOrders();
  const options = (orders.data?.items ?? []).map((order) =>
    toOption(order, t("number", { number: order.number })),
  );
  return <StockScreen orders={options} />;
}

/**
 * The order page's stock card, with the dialog that takes fabric from stock for this order.
 *
 * @param props - The order.
 * @param props.order - The order.
 * @returns The card and its dialog.
 */
export function OrderStockSection({ order }: Readonly<{ order: Order }>): ReactElement {
  const t = useTranslations("orders.card");
  const dir = DIRECTION[useLocale() as AppLocale];
  const [open, setOpen] = useState(false);
  const uses = useOrderStockUses(order.id);
  const items = useStockItems("all", "");
  const quantity = useQuantityText();
  return (
    <>
      <OrderStockCard
        uses={uses.data ?? []}
        loading={uses.isPending}
        quantityText={(use) => quantity({ unit: use.itemUnit, quantity: use.quantity })}
        onUse={() => setOpen(true)}
      />
      {open ? (
        <MovementDialog
          kind="use"
          items={items.data ?? []}
          orders={[toOption(order, t("number", { number: order.number }))]}
          fixedOrderId={order.id}
          onClose={() => setOpen(false)}
          dir={dir}
        />
      ) : null}
    </>
  );
}
