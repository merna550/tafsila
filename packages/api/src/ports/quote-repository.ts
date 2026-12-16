/** Quote repository port: cost build-ups of orders, price templates and the order lists pricing reads. Every method acts for `ctx` only (RLS, permission `money`). */
import type { CreatePriceTemplateInput, PriceTemplate, QuoteLine } from "@tafsila/schemas";
import type { AuthContext } from "./token-verifier";

/** A quote ready to store: every figure is already computed and checked by the service. */
export interface NewOrderQuote {
  readonly lines: QuoteLine[];
  readonly overheadPercent: number;
  readonly costPiastres: number;
  readonly marginPercent: number;
  readonly suggestedPiastres: number;
  readonly finalPiastres: number;
}

/** A stored quote. */
export interface StoredQuote extends NewOrderQuote {
  readonly orderId: string;
  /** ISO time of the last save. */
  readonly updatedAt: string;
}

/** An earlier order of the same garment type, with the cost of its quote when it has one. */
export interface SimilarOrderRow {
  readonly orderId: string;
  readonly number: number;
  readonly title: string;
  readonly pricePiastres: number;
  readonly createdAt: string;
  readonly costPiastres: number | null;
}

/** A delivered order with the cost of its quote. */
export interface DeliveredQuoteRow {
  readonly orderId: string;
  readonly number: number;
  readonly title: string;
  readonly clientName: string;
  readonly pricePiastres: number;
  readonly costPiastres: number;
}

/** Stores and reads quotes and templates. Another workshop's row behaves as if it did not exist. */
export interface QuoteRepository {
  /**
   * Reads the saved quote of an order.
   *
   * @param ctx - Verified caller.
   * @param orderId - Order id.
   * @returns The quote, or undefined when none is saved (or the order is not the caller's).
   */
  get(ctx: AuthContext, orderId: string): Promise<StoredQuote | undefined>;
  /**
   * Saves the quote of an order, replacing the previous one (last save wins).
   *
   * @param ctx - Verified caller.
   * @param orderId - Order id; the service has already checked it is the caller's.
   * @param quote - The computed quote.
   * @returns The stored quote.
   */
  save(ctx: AuthContext, orderId: string, quote: NewOrderQuote): Promise<StoredQuote>;
  /**
   * Lists the caller's price templates, oldest first.
   *
   * @param ctx - Verified caller.
   * @returns The templates.
   */
  listTemplates(ctx: AuthContext): Promise<PriceTemplate[]>;
  /**
   * Stores a template.
   *
   * @param ctx - Verified caller.
   * @param input - Validated template.
   * @returns The stored template.
   */
  createTemplate(ctx: AuthContext, input: CreatePriceTemplateInput): Promise<PriceTemplate>;
  /**
   * Deletes a template.
   *
   * @param ctx - Verified caller.
   * @param id - Template id.
   * @returns False when missing or not the caller's.
   */
  removeTemplate(ctx: AuthContext, id: string): Promise<boolean>;
  /**
   * Lists orders of one garment type created since a moment, newest first (at most 50).
   *
   * @param ctx - Verified caller.
   * @param filter - The garment type, the order to leave out and the earliest creation time.
   * @returns The orders.
   */
  listSimilar(
    ctx: AuthContext,
    filter: { readonly garmentType: string; readonly excludeOrderId: string; readonly since: Date },
  ): Promise<SimilarOrderRow[]>;
  /**
   * Lists delivered orders that have a saved quote.
   *
   * @param ctx - Verified caller.
   * @returns The orders with their cost.
   */
  listDelivered(ctx: AuthContext): Promise<DeliveredQuoteRow[]>;
  /**
   * Whether the caller may see money amounts of her workshop (permission `money`).
   *
   * @param ctx - Verified caller.
   * @returns True when quotes may be read and written.
   */
  canSeeMoney(ctx: AuthContext): Promise<boolean>;
}
