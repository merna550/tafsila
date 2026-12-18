/** Query keys of the orders feature. Mutations invalidate `orderKeys.all`, which covers the board and every order. */
import { ORDERS_KEY } from "@/entities/order";

/** Prefix of everything about orders. */
const ALL = ORDERS_KEY;

/**
 * Key of the board list.
 *
 * @param clientId - Only this client's orders, or "" for all.
 * @returns The query key.
 */
function list(clientId: string): readonly ["orders", { clientId: string }] {
  return ["orders", { clientId }] as const;
}

/**
 * Key of one order.
 *
 * @param id - Order id.
 * @returns The query key.
 */
function detail(id: string): readonly ["orders", string] {
  return ["orders", id] as const;
}

/**
 * Key of the payments (ledger) of one order; it sits under the order, so refreshing the order refreshes its history.
 *
 * @param id - Order id.
 * @returns The query key.
 */
function payments(id: string): readonly ["orders", string, "payments"] {
  return ["orders", id, "payments"] as const;
}

/** All query keys of the feature. */
export const orderKeys = { all: ALL, list, detail, payments };
