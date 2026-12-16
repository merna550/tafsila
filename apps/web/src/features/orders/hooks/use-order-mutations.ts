"use client";
/** Hooks that create, edit, move and delete an order; each refreshes the cached board and orders when it succeeds. */
import {
  orderPaymentSchema,
  orderSchema,
  type CreateOrderPaymentInput,
  type Order,
  type OrderPayment,
  type OrderStage,
} from "@tafsila/schemas";
import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest } from "@/shared/api";
import { toCreateBody, toUpdateBody, type OrderFormValues } from "../model/order-form.schema";
import { orderKeys } from "./query-keys";

/**
 * Returns a function that marks every cached order list and order as stale.
 *
 * @param refetchType - "active" refetches what is on screen; "inactive" leaves it alone (a deleted order's page).
 * @returns The invalidation function.
 */
function useInvalidateOrders(refetchType: "active" | "inactive" = "active"): () => Promise<void> {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: orderKeys.all, refetchType });
}

/**
 * Creates an order from the dialog's values.
 *
 * @returns The mutation; its result is the new order.
 */
export function useCreateOrder(): UseMutationResult<Order, Error, OrderFormValues> {
  const invalidate = useInvalidateOrders();
  return useMutation({
    mutationFn: (values: OrderFormValues) =>
      apiRequest("/orders", { method: "POST", body: toCreateBody(values), schema: orderSchema }),
    onSuccess: invalidate,
  });
}

/**
 * Edits an order from the dialog's values.
 *
 * @param id - Order id.
 * @returns The mutation; its result is the updated order.
 */
export function useUpdateOrder(id: string): UseMutationResult<Order, Error, OrderFormValues> {
  const invalidate = useInvalidateOrders();
  return useMutation({
    mutationFn: (values: OrderFormValues) =>
      apiRequest(`/orders/${id}`, { method: "PATCH", body: toUpdateBody(values), schema: orderSchema }),
    onSuccess: invalidate,
  });
}

/**
 * Records a payment on an order; the server adds it to the ledger and moves the paid amount.
 *
 * @param id - Order id.
 * @returns The mutation; its variable is the payment, its result the stored payment.
 */
export function useRecordPayment(
  id: string,
): UseMutationResult<OrderPayment, Error, CreateOrderPaymentInput> {
  const invalidate = useInvalidateOrders();
  return useMutation({
    mutationFn: (payment: CreateOrderPaymentInput) =>
      apiRequest(`/orders/${id}/payments`, { method: "POST", body: payment, schema: orderPaymentSchema }),
    onSuccess: invalidate,
  });
}

/**
 * Moves an order to another stage.
 *
 * @param id - Order id.
 * @returns The mutation; its variable is the new stage.
 */
export function useChangeStage(id: string): UseMutationResult<Order, Error, OrderStage> {
  const invalidate = useInvalidateOrders();
  return useMutation({
    mutationFn: (stage: OrderStage) =>
      apiRequest(`/orders/${id}/stage`, { method: "POST", body: { stage }, schema: orderSchema }),
    onSuccess: invalidate,
  });
}

/**
 * Deletes an order.
 *
 * @param id - Order id.
 * @returns The mutation.
 */
export function useDeleteOrder(id: string): UseMutationResult<undefined, Error, void> {
  const invalidate = useInvalidateOrders("inactive");
  return useMutation({
    mutationFn: () => apiRequest(`/orders/${id}`, { method: "DELETE", schema: z.undefined() }),
    onSuccess: invalidate,
  });
}
