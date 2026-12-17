/** Portfolio repository port: the caller's own portfolio rows, the delivered orders' photos to pick from and the public read by slug. */
import type { AuthContext } from "./token-verifier";

/** One stored portfolio item (the photo path, never a signed URL). */
export interface PortfolioRow {
  readonly id: string;
  readonly orderId: string | null;
  readonly photoPath: string;
  readonly caption: string;
  readonly position: number;
}

/** A delivered order with photos: its title and stored photo paths (no client). */
export interface PortfolioCandidateRow {
  readonly orderId: string;
  readonly title: string;
  readonly photoPaths: readonly string[];
}

/** What the public card needs of an item: no order, no owner. */
export interface PublicPortfolioRow {
  readonly id: string;
  readonly photoPath: string;
  readonly caption: string;
}

/** Stores portfolio items; the database applies the access rules (RLS) for the authenticated calls. */
export interface PortfolioRepository {
  /**
   * Lists the caller's items in order.
   *
   * @param ctx - Verified caller.
   * @returns The items.
   */
  list(ctx: AuthContext): Promise<PortfolioRow[]>;
  /**
   * Adds an item at the end.
   *
   * @param ctx - Verified caller.
   * @param item - Order id (null for an upload), photo path and caption.
   * @returns The stored item.
   * @throws {AppError} PORTFOLIO_LIMIT at 24 items, PORTFOLIO_DUPLICATE when the photo is already in the portfolio.
   */
  add(
    ctx: AuthContext,
    item: { readonly orderId: string | null; readonly photoPath: string; readonly caption: string },
  ): Promise<PortfolioRow>;
  /**
   * Removes one item.
   *
   * @param ctx - Verified caller.
   * @param id - Item id.
   * @returns The removed item, or undefined when missing or not the caller's.
   */
  remove(ctx: AuthContext, id: string): Promise<PortfolioRow | undefined>;
  /**
   * Removes the items that show one photo (the photo was deleted).
   *
   * @param ctx - Verified caller.
   * @param photoPath - Object path.
   */
  removeByPath(ctx: AuthContext, photoPath: string): Promise<void>;
  /**
   * Rewrites the positions to follow `ids`.
   *
   * @param ctx - Verified caller.
   * @param ids - Every item id of the caller once, in the new order.
   * @returns False when `ids` is not exactly the caller's items.
   */
  reorder(ctx: AuthContext, ids: readonly string[]): Promise<boolean>;
  /**
   * Lists the caller's delivered orders that have photos, newest first.
   *
   * @param ctx - Verified caller.
   * @returns At most 50 orders.
   */
  candidates(ctx: AuthContext): Promise<PortfolioCandidateRow[]>;
  /**
   * Reads the portfolio of a workshop whose request link is on. Needs no account.
   *
   * @param slug - The workshop's link name.
   * @returns The items in order (empty when the slug is unknown or the link is off).
   */
  publicBySlug(slug: string): Promise<PublicPortfolioRow[]>;
}
