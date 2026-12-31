"use client";
/** The orders board of the dev gallery with its header switch, so the screen can be looked at without data. */
import type { Order } from "@tafsila/schemas";
import { PageHeader } from "@tafsila/ui";
import type { ReactElement } from "react";
import { OrdersView, OrdersViewSwitch, useOrdersViewState } from "@/features/orders";

/**
 * Renders the header (title, count, board/list switch) and the chosen view.
 *
 * @param props - The sample orders and the header texts.
 * @param props.orders - Sample orders.
 * @param props.title - Page title.
 * @param props.description - Line under the title.
 * @returns The gallery content.
 */
export function OrdersGalleryView({
  orders,
  title,
  description,
}: Readonly<{ orders: readonly Order[]; title: string; description: string }>): ReactElement {
  const state = useOrdersViewState();
  return (
    <>
      <PageHeader title={title} description={description} actions={<OrdersViewSwitch state={state} />} />
      <OrdersView orders={orders} today="2026-12-12" state={state} />
    </>
  );
}
