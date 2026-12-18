"use client";
/** Mutations of the pricing screen: save the quote, set its price on the order, save a template. */
import {
  orderQuoteSchema,
  orderSchema,
  priceTemplateSchema,
  type CreatePriceTemplateInput,
  type Order,
  type OrderQuote,
  type PriceTemplate,
  type SaveOrderQuoteInput,
} from "@tafsila/schemas";
import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { orderKeys } from "@/features/orders";
import { apiRequest } from "@/shared/api";
import { pricingKeys } from "./query-keys";

/**
 * Saves the quote (last save wins); the answer goes straight into the cache.
 *
 * @param orderId - Order id.
 * @returns The mutation; its variable is the body.
 */
export function useSaveQuote(orderId: string): UseMutationResult<OrderQuote, Error, SaveOrderQuoteInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SaveOrderQuoteInput) =>
      apiRequest(`/orders/${orderId}/quote`, { method: "PUT", body, schema: orderQuoteSchema }),
    onSuccess: (data) => queryClient.setQueryData(pricingKeys.quote(orderId), data),
  });
}

/**
 * Sets the order price to the saved quote's final price; the order, its history and the loss list are refreshed.
 *
 * @param orderId - Order id.
 * @returns The mutation.
 */
export function useApplyQuote(orderId: string): UseMutationResult<Order, Error, void> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest(`/orders/${orderId}/quote/apply`, { method: "POST", schema: orderSchema }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.all }),
  });
}

/**
 * Saves the cost lines and margin as a template.
 *
 * @returns The mutation; its variable is the body.
 */
export function useCreateTemplate(): UseMutationResult<PriceTemplate, Error, CreatePriceTemplateInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePriceTemplateInput) =>
      apiRequest("/price-templates", { method: "POST", body, schema: priceTemplateSchema }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: pricingKeys.templates }),
  });
}
