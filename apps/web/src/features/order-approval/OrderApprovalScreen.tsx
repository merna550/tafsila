"use client";
/** The /orders/[id]/approval screen: loads the order, its live link and its history, then shows the approval board. */
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { useOrder, useOrderEvents } from "@/features/orders";
import { ApiError } from "@/shared/api";
import { DataState } from "@/shared/data-state";
import { ApprovalBody } from "./ApprovalBody";
import { useOrderApproval } from "./hooks/use-order-approval";

/**
 * Loads the order (another user's order or a bad id shows the standard not-found page), the live link and the events.
 *
 * @param props - The order id.
 * @param props.id - Order id from the URL.
 * @returns The screen.
 */
export function OrderApprovalScreen({ id }: Readonly<{ id: string }>): ReactElement {
  const queries = [useOrder(id), useOrderApproval(id), useOrderEvents(id)] as const;
  const [order, approval, events] = queries;
  const error = queries.find((query) => query.error)?.error;
  if (error instanceof ApiError && (error.kind === "not-found" || error.kind === "validation")) notFound();
  return (
    <DataState
      isPending={queries.some((query) => query.isPending)}
      error={error}
      isEmpty={false}
      onRetry={() => queries.forEach((query) => void query.refetch())}
    >
      {order.data && approval.data !== undefined && events.data ? (
        <ApprovalBody order={order.data} approval={approval.data} events={events.data.items} />
      ) : null}
    </DataState>
  );
}
