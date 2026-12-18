"use client";
/** Hook that loads the ledger of one order: every payment, oldest first, voided ones included. */
import { orderPaymentListSchema, type OrderPayment } from "@tafsila/schemas";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";
import { orderKeys } from "./query-keys";

/**
 * Loads the payments of an order.
 *
 * @param orderId - Order id.
 * @returns The query; its data is the payments.
 */
export function useOrderPayments(orderId: string): UseQueryResult<OrderPayment[]> {
  return useQuery({
    queryKey: orderKeys.payments(orderId),
    queryFn: async ({ signal }) =>
      (await apiRequest(`/orders/${orderId}/payments`, { schema: orderPaymentListSchema, signal })).items,
  });
}
