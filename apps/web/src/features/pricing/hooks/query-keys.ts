/** Query keys of the pricing feature. They sit under the orders prefix, so refreshing orders refreshes the quote and the lists with it. */
import { orderKeys } from "@/features/orders";

/**
 * Key of one order's quote.
 *
 * @param orderId - Order id.
 * @returns The query key.
 */
function quote(orderId: string): readonly [...ReturnType<typeof orderKeys.detail>, "quote"] {
  return [...orderKeys.detail(orderId), "quote"] as const;
}

/**
 * Key of the earlier prices of one order's garment type.
 *
 * @param orderId - Order id.
 * @returns The query key.
 */
function similar(orderId: string): readonly [...ReturnType<typeof orderKeys.detail>, "similar-prices"] {
  return [...orderKeys.detail(orderId), "similar-prices"] as const;
}

/** Key of the loss list. */
const LOSS_LIST = [...orderKeys.all, "loss-list"] as const;

/** Key of the price templates (they do not belong to an order). */
const TEMPLATES = ["price-templates"] as const;

/** All query keys of the feature. */
export const pricingKeys = { quote, similar, lossList: LOSS_LIST, templates: TEMPLATES };
