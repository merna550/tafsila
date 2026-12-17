"use client";
/** The /orders/[id]/fitting screen: loads the order and its pending corrections, then shows the fitting board. */
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { useOrder } from "@/features/orders";
import { ApiError } from "@/shared/api";
import { DataState } from "@/shared/data-state";
import { FittingBody } from "./FittingBody";
import { useFitCorrections } from "./hooks/use-fit-corrections";

/**
 * Loads the order (another user's order or a bad id shows the standard not-found page) and the corrections.
 *
 * @param props - The order id.
 * @param props.id - Order id from the URL.
 * @returns The screen.
 */
export function FittingScreen({ id }: Readonly<{ id: string }>): ReactElement {
  const order = useOrder(id);
  const corrections = useFitCorrections(id);
  const error = order.error ?? corrections.error;
  if (error instanceof ApiError && (error.kind === "not-found" || error.kind === "validation")) notFound();
  return (
    <DataState
      isPending={order.isPending || corrections.isPending}
      error={error}
      isEmpty={false}
      onRetry={() => {
        void order.refetch();
        void corrections.refetch();
      }}
    >
      {order.data && corrections.data ? <FittingBody order={order.data} server={corrections.data} /> : null}
    </DataState>
  );
}
