/** Use cases for fabric stock (FR-WS-25): items, purchases, uses on an order, adjustments, low items and value. */
import type {
  CreateStockItemInput,
  CreateStockMovementInput,
  ListStockQuery,
  OrderStockUse,
  StockItem,
  StockMovement,
  StockSummary,
  UpdateStockItemInput,
} from "@tafsila/schemas";
import { stockValuePiastres } from "@tafsila/utils";
import { AppError, NotFoundError } from "../domain/errors";
import type { OrderRepository } from "../ports/order-repository";
import type { StockMovementResult, StockRepository } from "../ports/stock-repository";
import type { AuthContext } from "../ports/token-verifier";

/** Ports the stock use cases need. */
export interface StockDeps {
  readonly stock: StockRepository;
  readonly orders: OrderRepository;
}

/**
 * Lists items.
 *
 * @param deps - Stock repository.
 * @param ctx - Verified caller.
 * @param query - Filters.
 * @returns The items.
 */
export function listStock(
  deps: Pick<StockDeps, "stock">,
  ctx: AuthContext,
  query: ListStockQuery,
): Promise<StockItem[]> {
  return deps.stock.list(ctx, query);
}

/**
 * Creates an item with quantity 0.
 *
 * @param deps - Stock repository.
 * @param ctx - Verified caller.
 * @param input - Validated item.
 * @returns The stored item.
 */
export function createStockItem(
  deps: Pick<StockDeps, "stock">,
  ctx: AuthContext,
  input: CreateStockItemInput,
): Promise<StockItem> {
  return deps.stock.create(ctx, input);
}

/**
 * Changes an item's details or archives it.
 *
 * @param deps - Stock repository.
 * @param ctx - Verified caller.
 * @param id - Item id.
 * @param patch - Validated changes.
 * @returns The item.
 * @throws {AppError} STOCK_ITEM_NOT_FOUND.
 */
export async function updateStockItem(
  deps: Pick<StockDeps, "stock">,
  ctx: AuthContext,
  id: string,
  patch: UpdateStockItemInput,
): Promise<StockItem> {
  const item = await deps.stock.update(ctx, id, patch);
  if (!item) throw new AppError("STOCK_ITEM_NOT_FOUND");
  return item;
}

/**
 * Deletes an item that has no movements.
 *
 * @param deps - Stock repository.
 * @param ctx - Verified caller.
 * @param id - Item id.
 * @throws {AppError} STOCK_ITEM_NOT_FOUND; STOCK_ITEM_HAS_MOVEMENTS when it has history (archive it instead).
 */
export async function deleteStockItem(
  deps: Pick<StockDeps, "stock">,
  ctx: AuthContext,
  id: string,
): Promise<void> {
  if (!(await deps.stock.remove(ctx, id))) throw new AppError("STOCK_ITEM_NOT_FOUND");
}

/**
 * Records a purchase, a use or an adjustment. A use is stored negative and may name one of the caller's orders.
 *
 * @param deps - Stock and order repositories.
 * @param ctx - Verified caller.
 * @param itemId - Item id.
 * @param input - Validated movement (a purchase or use sends a positive quantity).
 * @returns The movement and the item with its new quantity.
 * @throws {AppError} STOCK_ITEM_NOT_FOUND; STOCK_NOT_ENOUGH; STOCK_ITEM_ARCHIVED.
 * @throws {NotFoundError} When the named order is missing or not the caller's.
 */
export async function recordStockMovement(
  deps: StockDeps,
  ctx: AuthContext,
  itemId: string,
  input: CreateStockMovementInput,
): Promise<StockMovementResult> {
  if (input.orderId && !(await deps.orders.get(ctx, input.orderId))) throw new NotFoundError("order");
  const result = await deps.stock.addMovement(ctx, itemId, {
    kind: input.kind,
    quantity: input.kind === "use" ? -input.quantity : input.quantity,
    orderId: input.orderId ?? null,
    costPiastres: input.costPiastres ?? null,
    note: input.note ?? null,
  });
  if (!result) throw new AppError("STOCK_ITEM_NOT_FOUND");
  return result;
}

/**
 * Lists the movements of an item, newest first.
 *
 * @param deps - Stock repository.
 * @param ctx - Verified caller.
 * @param itemId - Item id.
 * @returns The movements.
 * @throws {AppError} STOCK_ITEM_NOT_FOUND.
 */
export async function listStockMovements(
  deps: Pick<StockDeps, "stock">,
  ctx: AuthContext,
  itemId: string,
): Promise<StockMovement[]> {
  if (!(await deps.stock.get(ctx, itemId))) throw new AppError("STOCK_ITEM_NOT_FOUND");
  return deps.stock.listMovements(ctx, itemId);
}

/**
 * Lists the stock used on one of the caller's orders, newest first.
 *
 * @param deps - Stock and order repositories.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @returns The uses with the item name and colour.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 */
export async function listOrderStockUses(
  deps: StockDeps,
  ctx: AuthContext,
  orderId: string,
): Promise<OrderStockUse[]> {
  if (!(await deps.orders.get(ctx, orderId))) throw new NotFoundError("order");
  return deps.stock.listUses(ctx, orderId);
}

/**
 * Counts the live items, finds the low ones (quantity at or below `lowAt`) and values the stock. The value is null
 * for a caller without the `money` permission.
 *
 * @param deps - Stock repository.
 * @param ctx - Verified caller.
 * @returns The summary.
 */
export async function getStockSummary(
  deps: Pick<StockDeps, "stock">,
  ctx: AuthContext,
): Promise<StockSummary> {
  const [items, canSeeMoney] = await Promise.all([
    deps.stock.list(ctx, { archived: false }),
    deps.stock.canSeeMoney(ctx),
  ]);
  const lowItems = items
    .filter((item) => item.lowAt !== null && item.quantity <= item.lowAt)
    .sort((a, b) => a.quantity - b.quantity || a.name.localeCompare(b.name));
  return {
    count: items.length,
    lowItems: canSeeMoney ? lowItems : lowItems.map((item) => ({ ...item, costPiastres: null })),
    valuePiastres: canSeeMoney ? stockValuePiastres(items) : null,
  };
}
