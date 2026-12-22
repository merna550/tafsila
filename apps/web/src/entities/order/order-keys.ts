/** The query-key prefix of everything the orders feature caches (board, lists, one order and its ledger), shared so another feature (accepting a request) can refresh it without importing the orders feature. */

/** Prefix of the orders queries; invalidate it after an order is created or changed elsewhere. */
export const ORDERS_KEY = ["orders"] as const;
