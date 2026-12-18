"use client";
/** The /orders screen: the six-stage board, the "new order" button and its dialog. */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { PageHeader } from "@tafsila/ui";
import { DataState } from "@/shared/data-state";
import { NewOrderAction } from "./NewOrderAction";
import { OrdersView } from "./components/OrdersView";
import { useOrders } from "./hooks/use-orders";
import { todayText } from "./model/order-view";

/**
 * Loads the orders and composes the board screen.
 *
 * @returns The screen.
 */
export function OrdersScreen(): ReactElement {
  const t = useTranslations("orders");
  const orders = useOrders();
  const items = orders.data?.items ?? [];
  const open = items.filter((order) => order.stage !== "delivered").length;
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={orders.data ? t("subtitle", { open }) : undefined}
        actions={<NewOrderAction />}
      />
      <DataState
        isPending={orders.isPending}
        error={orders.error}
        isEmpty={orders.data !== undefined && items.length === 0}
        onRetry={() => void orders.refetch()}
        emptyTitle={t("empty.title")}
        emptyDescription={t("empty.description")}
      >
        <OrdersView orders={items} today={todayText(new Date())} />
      </DataState>
    </div>
  );
}
