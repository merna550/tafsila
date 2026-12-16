/** Stock repository port: items the workshop holds and the movements that change them. Every method acts for `ctx` only (RLS). */
import type {
  ListStockQuery,
  OrderStockUse,
  StockItem,
  StockMovement,
  UpdateStockItemInput,
  CreateStockItemInput,
} from "@tafsila/schemas";
import type { AuthContext } from "./token-verifier";

/** A movement ready to store: the quantity is already signed and every default is filled in. */
export interface NewStockMovement {
  readonly kind: StockMovement["kind"];
  readonly quantity: number;
  readonly orderId: string | null;
  readonly costPiastres: number | null;
  readonly note: string | null;
}

/** An item and the movement that last changed it. */
export interface StockMovementResult {
  readonly movement: StockMovement;
  readonly item: StockItem;
}

/** Stores and reads the caller's stock. Another workshop's item behaves as if it did not exist. */
export interface StockRepository {
  /**
   * Lists items, by kind then name.
   *
   * @param ctx - Verified caller.
   * @param query - Filters (kind, search text, archived).
   * @returns The items.
   */
  list(ctx: AuthContext, query: ListStockQuery): Promise<StockItem[]>;
  /**
   * Reads one item.
   *
   * @param ctx - Verified caller.
   * @param id - Item id.
   * @returns The item, or undefined when missing or not the caller's.
   */
  get(ctx: AuthContext, id: string): Promise<StockItem | undefined>;
  /**
   * Creates an item with quantity 0.
   *
   * @param ctx - Verified caller.
   * @param input - Validated item.
   * @returns The stored item.
   */
  create(ctx: AuthContext, input: CreateStockItemInput): Promise<StockItem>;
  /**
   * Changes an item's details, or archives and restores it. The quantity is never changed here.
   *
   * @param ctx - Verified caller.
   * @param id - Item id.
   * @param patch - Validated changes.
   * @returns The item, or undefined when missing or not the caller's.
   */
  update(ctx: AuthContext, id: string, patch: UpdateStockItemInput): Promise<StockItem | undefined>;
  /**
   * Deletes an item that has no movements.
   *
   * @param ctx - Verified caller.
   * @param id - Item id.
   * @returns False when missing or not the caller's.
   * @throws {AppError} STOCK_ITEM_HAS_MOVEMENTS when the item has history.
   */
  remove(ctx: AuthContext, id: string): Promise<boolean>;
  /**
   * Stores one movement and changes the item's quantity in the same transaction; parallel movements queue up.
   *
   * @param ctx - Verified caller.
   * @param itemId - Item id.
   * @param movement - The movement.
   * @returns The movement and the item, or undefined when the item is missing or not the caller's.
   * @throws {AppError} STOCK_NOT_ENOUGH when the quantity would go below 0; STOCK_ITEM_ARCHIVED for an archived item.
   */
  addMovement(
    ctx: AuthContext,
    itemId: string,
    movement: NewStockMovement,
  ): Promise<StockMovementResult | undefined>;
  /**
   * Lists the movements of one item, newest first.
   *
   * @param ctx - Verified caller.
   * @param itemId - Item id.
   * @returns The movements.
   */
  listMovements(ctx: AuthContext, itemId: string): Promise<StockMovement[]>;
  /**
   * Lists the uses of stock recorded for one order, newest first, with the item each took from.
   *
   * @param ctx - Verified caller.
   * @param orderId - Order id.
   * @returns The uses.
   */
  listUses(ctx: AuthContext, orderId: string): Promise<OrderStockUse[]>;
  /**
   * Whether the caller may see money amounts of her workshop (permission `money`).
   *
   * @param ctx - Verified caller.
   * @returns True when costs and the stock value may be shown.
   */
  canSeeMoney(ctx: AuthContext): Promise<boolean>;
}
