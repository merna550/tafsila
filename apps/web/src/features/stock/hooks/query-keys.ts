/** Query keys of the stock feature. Every stock change invalidates `stockKeys.all` and `stockKeys.usesAll`. */

/** Prefix of everything about stock items and the summary. */
const ALL = ["stock"] as const;

/** Prefix of the uses of stock on orders. */
const USES_ALL = ["stock-uses"] as const;

/**
 * Key of one list of items.
 *
 * @param kind - Item kind, or "all".
 * @param q - Search text.
 * @returns The query key.
 */
function list(kind: string, q: string): readonly ["stock", { kind: string; q: string }] {
  return ["stock", { kind, q }] as const;
}

/**
 * Key of the summary (count, low items, value).
 *
 * @returns The query key.
 */
function summary(): readonly ["stock", "summary"] {
  return ["stock", "summary"] as const;
}

/**
 * Key of the stock used on one order.
 *
 * @param orderId - Order id.
 * @returns The query key.
 */
function uses(orderId: string): readonly ["stock-uses", string] {
  return ["stock-uses", orderId] as const;
}

/** All query keys of the feature. */
export const stockKeys = { all: ALL, usesAll: USES_ALL, list, summary, uses };
