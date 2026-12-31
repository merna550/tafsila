/** The shape of the orders screen's view state: which view, the list search and the stage filter. */
import type { OrderStage } from "@tafsila/schemas";

/** The two ways to see the orders. */
export type OrdersViewMode = "board" | "list";

/** The chosen view and the list search, shared by the header switch and the view below it. */
export interface OrdersViewState {
  /** Board or list. */
  readonly mode: OrdersViewMode;
  /** Switches the view and records it in the address. */
  readonly choose: (next: OrdersViewMode) => void;
  /** The list search text. */
  readonly query: string;
  /** Changes the list search text. */
  readonly setQuery: (query: string) => void;
  /** The list's stage filter: a stage, or "all". */
  readonly stage: OrderStage | "all";
  /** Changes the stage filter. */
  readonly setStage: (stage: OrderStage | "all") => void;
}
