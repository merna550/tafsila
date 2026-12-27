/** Checks the stock item an order links to as its fabric or lining (SRS FR-WS-05, ADR-518). */
import type { StockKind } from "@tafsila/schemas";
import { AppError, ValidationError } from "../domain/errors";
import type { StockRepository } from "../ports/stock-repository";
import type { AuthContext } from "../ports/token-verifier";

/** What a link may point at: the order's own stock, not archived, of the right kind. */
export interface StockItemLink {
  readonly id: string | null | undefined;
  /** The id the order holds now: an unchanged link is not checked again, so an item archived later does not block an edit. */
  readonly currentId: string | null;
  readonly kind: Extract<StockKind, "fabric" | "lining">;
}

/**
 * Checks that a stock item can be linked: it is the caller's workshop's, not archived, and of the wanted kind.
 * An id equal to the stored one is accepted as is.
 *
 * @param deps - Stock repository.
 * @param ctx - Verified caller.
 * @param link - The id to link, the stored id and the kind it must have.
 * @throws {AppError} STOCK_ITEM_NOT_FOUND when missing or another workshop's; STOCK_ITEM_ARCHIVED when archived.
 * @throws {ValidationError} When the item is of another kind (e.g. a lining as fabric).
 */
export async function assertStockItemUsable(
  deps: { readonly stock: Pick<StockRepository, "get"> },
  ctx: AuthContext,
  link: StockItemLink,
): Promise<void> {
  if (!link.id || link.id === link.currentId) return;
  const item = await deps.stock.get(ctx, link.id);
  if (!item) throw new AppError("STOCK_ITEM_NOT_FOUND");
  if (item.archivedAt) throw new AppError("STOCK_ITEM_ARCHIVED");
  if (item.kind !== link.kind) {
    throw new ValidationError({ [`${link.kind}ItemId`]: `The item is a ${item.kind}, not a ${link.kind}` });
  }
}
