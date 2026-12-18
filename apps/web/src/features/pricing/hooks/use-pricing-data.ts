"use client";
/** Hooks that load what the pricing screen shows: the quote, earlier prices of the same garment, the loss list and the price templates. */
import {
  lossOrderListSchema,
  orderQuoteSchema,
  priceTemplateListSchema,
  similarPriceListSchema,
  type LossOrder,
  type OrderQuote,
  type PriceTemplate,
  type SimilarPrice,
} from "@tafsila/schemas";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";
import { pricingKeys } from "./query-keys";

/**
 * Loads an order's quote (a prefill from the fabric calculation and stock when nothing is saved yet).
 *
 * @param orderId - Order id.
 * @returns The TanStack query.
 */
export function useOrderQuote(orderId: string): UseQueryResult<OrderQuote> {
  return useQuery({
    queryKey: pricingKeys.quote(orderId),
    queryFn: ({ signal }) => apiRequest(`/orders/${orderId}/quote`, { schema: orderQuoteSchema, signal }),
  });
}

/**
 * Loads the earlier orders of the same garment type with what they sold for; a failure only hides the card.
 *
 * @param orderId - Order id.
 * @returns The items, or an empty list while loading or on failure.
 */
export function useSimilarPrices(orderId: string): readonly SimilarPrice[] {
  const query = useQuery({
    queryKey: pricingKeys.similar(orderId),
    queryFn: ({ signal }) =>
      apiRequest(`/orders/${orderId}/similar-prices`, { schema: similarPriceListSchema, signal }),
  });
  return query.data?.items ?? [];
}

/**
 * Loads the most recent delivered order that earned too little (the list has no garment type, so the card shows the newest entry); a failure only hides the card.
 *
 * @returns The newest loss, or null.
 */
export function useLatestLoss(): LossOrder | null {
  const query = useQuery({
    queryKey: pricingKeys.lossList,
    queryFn: ({ signal }) => apiRequest("/orders/loss-list", { schema: lossOrderListSchema, signal }),
  });
  return query.data?.items[0] ?? null;
}

/**
 * Loads the saved price templates; a failure shows none.
 *
 * @returns The templates.
 */
export function usePriceTemplates(): readonly PriceTemplate[] {
  const query = useQuery({
    queryKey: pricingKeys.templates,
    queryFn: ({ signal }) => apiRequest("/price-templates", { schema: priceTemplateListSchema, signal }),
  });
  return query.data?.items ?? [];
}
