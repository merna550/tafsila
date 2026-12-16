/** The kind tabs of the stock list: one kind of item, or all of them. */
import type { StockKind } from "@tafsila/schemas";

/** A kind tab: one kind, or every kind. */
export type StockKindFilter = StockKind | "all";
