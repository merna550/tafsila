"use client";
/** Hooks that load the signed-in user's orders: the whole board (one page of 100) or one order. */
import { orderPageSchema, orderSchema, type Order } from "@tafsila/schemas";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";
import { orderKeys } from "./query-keys";

/** The most orders the board loads at once (the API maximum page). */
export const BOARD_LIMIT = 100;

/**
 * Loads orders, newest first, for the board or for one client's profile.
 *
 * @param clientId - Only this client's orders; leave out for all.
 * @returns The TanStack query of the page.
 */
export function useOrders(clientId = ""): UseQueryResult<{ items: Order[]; total: number }> {
  return useQuery({
    queryKey: orderKeys.list(clientId),
    queryFn: ({ signal }) =>
      apiRequest("/orders", {
        schema: orderPageSchema,
        signal,
        query: { limit: BOARD_LIMIT, clientId: clientId || undefined },
      }),
  });
}

/**
 * Loads one order; an order of another user answers NOT_FOUND like a missing one.
 *
 * @param id - Order id.
 * @returns The TanStack query.
 */
export function useOrder(id: string): UseQueryResult<Order> {
  return useQuery({
    queryKey: orderKeys.detail(id),
    queryFn: ({ signal }) => apiRequest(`/orders/${id}`, { schema: orderSchema, signal }),
  });
}
