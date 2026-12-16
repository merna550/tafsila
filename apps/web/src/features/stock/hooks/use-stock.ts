"use client";
/** Hooks that read stock: the items (by kind and search), the summary, and what an order used. */
import {
  orderStockUseListSchema,
  stockItemListSchema,
  stockSummarySchema,
  type OrderStockUse,
  type StockItem,
  type StockSummary,
} from "@tafsila/schemas";
import { keepPreviousData, useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";
import type { StockKindFilter } from "../model/stock-kind";
import { stockKeys } from "./query-keys";

/**
 * Loads the items that are not archived; the previous list stays while a new search loads.
 *
 * @param kind - One kind, or "all".
 * @param q - Search in name, colour and place; empty for everything.
 * @returns The query; its data is the items.
 */
export function useStockItems(kind: StockKindFilter, q: string): UseQueryResult<StockItem[]> {
  return useQuery({
    queryKey: stockKeys.list(kind, q),
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) =>
      (
        await apiRequest("/stock", {
          schema: stockItemListSchema,
          signal,
          query: { kind: kind === "all" ? undefined : kind, q: q || undefined },
        })
      ).items,
  });
}

/**
 * Loads the count, the low items and the stock value (the value is null without the money permission).
 *
 * @returns The query.
 */
export function useStockSummary(): UseQueryResult<StockSummary> {
  return useQuery({
    queryKey: stockKeys.summary(),
    queryFn: ({ signal }) => apiRequest("/stock/summary", { schema: stockSummarySchema, signal }),
  });
}

/**
 * Loads what was used from stock on one order, newest first.
 *
 * @param orderId - Order id.
 * @returns The query; its data is the uses.
 */
export function useOrderStockUses(orderId: string): UseQueryResult<OrderStockUse[]> {
  return useQuery({
    queryKey: stockKeys.uses(orderId),
    queryFn: async ({ signal }) =>
      (await apiRequest(`/orders/${orderId}/stock-uses`, { schema: orderStockUseListSchema, signal })).items,
  });
}
