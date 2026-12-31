"use client";
/** The /orders screen: the six-stage board, the "new order" button and its dialog. */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { PageHeader } from "@tafsila/ui";
import { RequestsBanner, RequestsDrawer, useDrawerState } from "@/features/incoming-requests";
import { DataState } from "@/shared/data-state";
import { NewOrderAction } from "./NewOrderAction";
import { OrdersView, OrdersViewSwitch, useOrdersViewState } from "./components/OrdersView";
import { useOrders } from "./hooks/use-orders";
import { todayText } from "./model/order-view";

/** Props for {@link OrdersScreen}. */
export interface OrdersScreenProps {
  /** Public request links are on in this environment (the page reads REQUEST_LINK_PUBLIC_ENABLED). */
  readonly requestLinkAvailable: boolean;
}

/**
 * Loads the orders and composes the board screen.
 *
 * @param props - The public-links flag, passed on to the requests drawer.
 * @returns The screen.
 */
export function OrdersScreen({ requestLinkAvailable }: Readonly<OrdersScreenProps>): ReactElement {
  const t = useTranslations("orders");
  const orders = useOrders();
  const drawer = useDrawerState();
  const view = useOrdersViewState();
  const items = orders.data?.items ?? [];
  const open = items.filter((order) => order.stage !== "delivered").length;
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={orders.data ? t("subtitle", { open }) : undefined}
        actions={
          <>
            <OrdersViewSwitch state={view} />
            <NewOrderAction />
          </>
        }
      />
      <RequestsBanner onOpen={() => drawer.setOpen(true)} />
      <DataState
        isPending={orders.isPending}
        error={orders.error}
        isEmpty={orders.data !== undefined && items.length === 0}
        onRetry={() => void orders.refetch()}
        skeleton="board"
        emptyTitle={t("empty.title")}
        emptyDescription={t("empty.description")}
      >
        <OrdersView orders={items} today={todayText(new Date())} state={view} />
      </DataState>
      <RequestsDrawer
        open={drawer.open}
        onOpenChange={drawer.setOpen}
        requestLinkAvailable={requestLinkAvailable}
      />
    </div>
  );
}
