"use client";
/** Hook that loads an order's history (oldest first): the stage track reads its dates from it. */
import { orderEventListSchema, type OrderEvent } from "@tafsila/schemas";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";
import { orderKeys } from "./query-keys";

/**
 * Loads the history of one order.
 *
 * @param id - Order id.
 * @returns The TanStack query holding the events.
 */
export function useOrderEvents(id: string): UseQueryResult<{ items: OrderEvent[] }> {
  return useQuery({
    queryKey: [...orderKeys.detail(id), "events"] as const,
    queryFn: ({ signal }) => apiRequest(`/orders/${id}/events`, { schema: orderEventListSchema, signal }),
  });
}
