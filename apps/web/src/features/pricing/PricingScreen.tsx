"use client";
/** The /orders/[id]/pricing screen: loads the order and its quote, then shows the pricing board. */
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { useOrder } from "@/features/orders";
import { ApiError } from "@/shared/api";
import { DataState } from "@/shared/data-state";
import { useOrderQuote } from "./hooks/use-pricing-data";
import { PricingBody } from "./PricingBody";

/**
 * Loads the order (another user's order or a bad id shows the standard not-found page) and the quote; a missing `money` permission shows the shared error state.
 *
 * @param props - The order id.
 * @param props.id - Order id from the URL.
 * @returns The screen.
 */
export function PricingScreen({ id }: Readonly<{ id: string }>): ReactElement {
  const order = useOrder(id);
  const quote = useOrderQuote(id);
  const error = order.error ?? quote.error;
  if (error instanceof ApiError && (error.kind === "not-found" || error.kind === "validation")) notFound();
  return (
    <DataState
      isPending={order.isPending || quote.isPending}
      error={error}
      isEmpty={false}
      onRetry={() => {
        void order.refetch();
        void quote.refetch();
      }}
    >
      {order.data && quote.data ? <PricingBody order={order.data} quote={quote.data} /> : null}
    </DataState>
  );
}
