/** Use cases for pricing (FR-WS-23, FR-WS-24): the cost build-up of an order, applying it as the price, templates, similar prices and the loss list. */
import type {
  CreatePriceTemplateInput,
  FabricCalc,
  LossOrder,
  Order,
  OrderQuote,
  PriceTemplate,
  QuoteLine,
  QuoteLineInput,
  SaveOrderQuoteInput,
  SimilarPrice,
  StockItem,
  WorkshopProfile,
} from "@tafsila/schemas";
import { LOSS_MARGIN_PERCENT } from "@tafsila/schemas";
import {
  isMarkupBelow,
  MILLI,
  markupPercent,
  priceQuote,
  roundToNearest50Egp,
  stockItemLabel,
  type PriceLineInput,
} from "@tafsila/utils";
import { assertNoLockedChange } from "../domain/change-request-guard";
import { cairoDay } from "../domain/cairo-day";
import { AppError, NotFoundError, ValidationError } from "../domain/errors";
import type { Clock } from "../ports/clock";
import type { FabricCalcRepository } from "../ports/fabric-calc-repository";
import type { OrderRepository } from "../ports/order-repository";
import type { QuoteRepository, StoredQuote } from "../ports/quote-repository";
import type { StockRepository } from "../ports/stock-repository";
import type { AuthContext } from "../ports/token-verifier";
import type { WorkshopProfileRepository } from "../ports/workshop-profile-repository";
import { assertPaidWithinPrice } from "./orders";

/** Ports the pricing use cases need. */
export interface OrderQuoteDeps {
  readonly orders: OrderRepository;
  readonly quotes: QuoteRepository;
  readonly stock: StockRepository;
  readonly workshopProfiles: WorkshopProfileRepository;
  readonly fabricCalcs: FabricCalcRepository;
  readonly clock: Clock;
}

/** The markup a prefilled quote starts with; the workshop changes it (ADR-446). */
const DEFAULT_MARGIN_PERCENT = 50;
/** Largest cost, suggestion or final price stored, in piastres (the order price limit). */
const MAX_PIASTRES = 1_000_000_000;
/** Characters of `YYYY-MM` in a Cairo day (`YYYY-MM-DD`). */
const MONTH_LENGTH = 7;
/** Months of history the similar prices look back. */
const SIMILAR_MONTHS = 12;

/**
 * Refuses a caller who may not see money: costs and prices of a quote are money data.
 *
 * @param deps - Quote repository.
 * @param ctx - Verified caller.
 * @throws {AppError} FORBIDDEN.
 */
async function assertMoney(deps: Pick<OrderQuoteDeps, "quotes">, ctx: AuthContext): Promise<void> {
  if (!(await deps.quotes.canSeeMoney(ctx))) throw new AppError("FORBIDDEN");
}

/**
 * Reads an order of the caller.
 *
 * @param deps - Order repository.
 * @param ctx - Verified caller.
 * @param id - Order id.
 * @returns The order.
 * @throws {NotFoundError} When missing or not the caller's.
 */
async function ownOrder(deps: Pick<OrderQuoteDeps, "orders">, ctx: AuthContext, id: string): Promise<Order> {
  const order = await deps.orders.get(ctx, id);
  if (!order) throw new NotFoundError("order");
  return order;
}

/**
 * Prices the entered lines and keeps each label on its line (the priced lines come back in the same order, overhead last).
 *
 * @param lines - Entered lines.
 * @param profile - The workshop's hourly rate and overhead (absent before the profile exists).
 * @param overheadPercent - Overhead to use.
 * @param marginPercent - Markup on cost.
 * @returns The priced quote with labelled lines.
 */
function pricedWithLabels(
  lines: readonly QuoteLineInput[],
  profile: Pick<WorkshopProfile, "hourlyRatePiastres"> | undefined,
  overheadPercent: number,
  marginPercent: number,
): { lines: QuoteLine[]; costPiastres: number; suggestedPiastres: number } {
  const entered: PriceLineInput[] = lines.map(({ kind, quantityMilli, unitPiastres }) => ({
    kind,
    quantityMilli,
    unitPiastres,
  }));
  const quote = priceQuote(entered, profile?.hourlyRatePiastres ?? null, overheadPercent, marginPercent);
  return {
    lines: quote.lines.map((line, index) => ({ ...line, label: lines[index]?.label ?? null })),
    costPiastres: quote.costPiastres,
    suggestedPiastres: quote.suggestedPiastres,
  };
}

/**
 * Turns a stored quote into the response.
 *
 * @param orderId - Order id.
 * @param stored - The quote.
 * @param saved - False for a prefill.
 * @returns The response.
 */
function toView(
  orderId: string,
  stored: Omit<StoredQuote, "orderId" | "updatedAt"> & { updatedAt: string | null },
  saved: boolean,
): OrderQuote {
  return {
    orderId,
    saved,
    lines: stored.lines,
    overheadPercent: stored.overheadPercent,
    costPiastres: stored.costPiastres,
    marginPercent: stored.marginPercent,
    suggestedPiastres: stored.suggestedPiastres,
    roundedPiastres: roundToNearest50Egp(stored.suggestedPiastres),
    finalPiastres: stored.finalPiastres,
    updatedAt: stored.updatedAt,
  };
}

/**
 * The length of one fabric kind in a saved calculation, in thousandths of a metre.
 *
 * @param calc - The calculation, when one is saved.
 * @param kind - `main` or `lining`.
 * @returns Milli-metres, 0 without a calculation or without that kind.
 */
function calcMilli(calc: FabricCalc | undefined, kind: "main" | "lining"): number {
  return Math.round((calc?.result.kinds.find((one) => one.kind === kind)?.lengthM ?? 0) * MILLI);
}

/**
 * The unit cost of the stock item a fabric or lining note stands for: the linked item first (archived or not), else an
 * unarchived item of the kind whose name or label ("Name · Colour") equals the note.
 *
 * @param items - Stock items that are not archived.
 * @param line - Which kind, the note and the linked item (null when typed by hand).
 * @returns Piastres per unit, or null when nothing matches or the item has no cost.
 */
function stockCost(
  items: readonly StockItem[],
  line: {
    readonly kind: "fabric" | "lining";
    readonly note: string | null;
    readonly linked: StockItem | undefined;
  },
): number | null {
  if (line.linked) return line.linked.costPiastres;
  const wanted = line.note?.trim().toLowerCase();
  if (!wanted) return null;
  const found = items.find(
    (item) =>
      item.kind === line.kind &&
      [item.name, stockItemLabel(item)].some((text) => text.trim().toLowerCase() === wanted),
  );
  return found?.costPiastres ?? null;
}

/**
 * Builds the starting lines of an order that has no saved quote: the metres of the linked version's saved fabric
 * calculation, unit costs of stock items named like the order's fabric and lining notes, and a labour line at the hourly rate.
 *
 * @param deps - Stock and fabric calculation repositories.
 * @param ctx - Verified caller.
 * @param order - The order.
 * @returns Lines to edit (blank where nothing is known).
 */
async function prefillLines(
  deps: Pick<OrderQuoteDeps, "stock" | "fabricCalcs">,
  ctx: AuthContext,
  order: Order,
): Promise<QuoteLineInput[]> {
  const [calc, items, fabricItem, liningItem] = await Promise.all([
    order.patternVersionId ? deps.fabricCalcs.latest(ctx, order.patternVersionId) : undefined,
    deps.stock.list(ctx, { archived: false }),
    order.fabricItemId ? deps.stock.get(ctx, order.fabricItemId) : undefined,
    order.liningItemId ? deps.stock.get(ctx, order.liningItemId) : undefined,
  ]);
  return [
    {
      kind: "main_fabric",
      label: order.fabricNote,
      quantityMilli: calcMilli(calc, "main"),
      unitPiastres: stockCost(items, { kind: "fabric", note: order.fabricNote, linked: fabricItem }) ?? 0,
    },
    {
      kind: "lining",
      label: order.liningNote,
      quantityMilli: calcMilli(calc, "lining"),
      unitPiastres: stockCost(items, { kind: "lining", note: order.liningNote, linked: liningItem }) ?? 0,
    },
    { kind: "labour", label: null, quantityMilli: 0, unitPiastres: null },
  ];
}

/**
 * Reads the saved quote of an order, or a prefill (not saved) when none exists yet.
 *
 * @param deps - Pricing ports.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @returns The quote.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 * @throws {AppError} FORBIDDEN without the money permission.
 */
export async function getOrderQuote(
  deps: OrderQuoteDeps,
  ctx: AuthContext,
  orderId: string,
): Promise<OrderQuote> {
  await assertMoney(deps, ctx);
  const order = await ownOrder(deps, ctx, orderId);
  const saved = await deps.quotes.get(ctx, orderId);
  if (saved) return toView(orderId, saved, true);
  const profile = await deps.workshopProfiles.get(ctx);
  const overheadPercent = profile?.overheadPercent ?? 0;
  const priced = pricedWithLabels(
    await prefillLines(deps, ctx, order),
    profile,
    overheadPercent,
    DEFAULT_MARGIN_PERCENT,
  );
  return toView(
    orderId,
    {
      ...priced,
      overheadPercent,
      marginPercent: DEFAULT_MARGIN_PERCENT,
      finalPiastres: priced.suggestedPiastres,
      updatedAt: null,
    },
    false,
  );
}

/**
 * Prices the entered lines and saves the result as the quote of the order (last save wins). The order price does not
 * change until the quote is applied.
 *
 * @param deps - Pricing ports.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @param input - Lines, markup and what to do with the rounding.
 * @returns The saved quote.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 * @throws {ValidationError} When the cost or a price is above the limit.
 * @throws {AppError} FORBIDDEN without the money permission.
 */
export async function saveOrderQuote(
  deps: OrderQuoteDeps,
  ctx: AuthContext,
  orderId: string,
  input: SaveOrderQuoteInput,
): Promise<OrderQuote> {
  await assertMoney(deps, ctx);
  await ownOrder(deps, ctx, orderId);
  const profile = await deps.workshopProfiles.get(ctx);
  const overheadPercent = input.overheadPercent ?? profile?.overheadPercent ?? 0;
  const priced = pricedWithLabels(input.lines, profile, overheadPercent, input.marginPercent);
  if (priced.suggestedPiastres > MAX_PIASTRES) {
    throw new ValidationError({ lines: "The cost is too large" });
  }
  const finalPiastres =
    input.finalPiastres ??
    (input.rounding === "50" ? roundToNearest50Egp(priced.suggestedPiastres) : priced.suggestedPiastres);
  const stored = await deps.quotes.save(ctx, orderId, {
    ...priced,
    overheadPercent,
    marginPercent: input.marginPercent,
    finalPiastres: Math.min(finalPiastres, MAX_PIASTRES),
  });
  return toView(orderId, stored, true);
}

/**
 * Sets the order's price to the quote's final price. The paid amount must fit in it; the database writes a `price` event.
 *
 * @param deps - Pricing ports.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @returns The updated order.
 * @throws {NotFoundError} When the order or its saved quote is missing.
 * @throws {AppError} ORDER_PAID_TOO_HIGH when what was paid is above the final price; FORBIDDEN without the money permission; CHANGE_REQUEST_REQUIRED when the client already approved and the price would change.
 */
export async function applyOrderQuote(
  deps: OrderQuoteDeps,
  ctx: AuthContext,
  orderId: string,
): Promise<Order> {
  await assertMoney(deps, ctx);
  const order = await ownOrder(deps, ctx, orderId);
  const quote = await deps.quotes.get(ctx, orderId);
  if (!quote) throw new NotFoundError("quote");
  assertPaidWithinPrice(quote.finalPiastres, order.paidPiastres);
  assertNoLockedChange(order, { pricePiastres: quote.finalPiastres });
  const updated = await deps.orders.update(ctx, orderId, { pricePiastres: quote.finalPiastres });
  if (!updated) throw new NotFoundError("order");
  return updated;
}

/**
 * Lists the price templates.
 *
 * @param deps - Quote repository.
 * @param ctx - Verified caller.
 * @returns The templates.
 * @throws {AppError} FORBIDDEN without the money permission.
 */
export async function listPriceTemplates(
  deps: Pick<OrderQuoteDeps, "quotes">,
  ctx: AuthContext,
): Promise<PriceTemplate[]> {
  await assertMoney(deps, ctx);
  return deps.quotes.listTemplates(ctx);
}

/**
 * Stores a price template.
 *
 * @param deps - Quote repository.
 * @param ctx - Verified caller.
 * @param input - Validated template.
 * @returns The stored template.
 * @throws {AppError} FORBIDDEN without the money permission.
 */
export async function createPriceTemplate(
  deps: Pick<OrderQuoteDeps, "quotes">,
  ctx: AuthContext,
  input: CreatePriceTemplateInput,
): Promise<PriceTemplate> {
  await assertMoney(deps, ctx);
  return deps.quotes.createTemplate(ctx, input);
}

/**
 * Deletes a price template.
 *
 * @param deps - Quote repository.
 * @param ctx - Verified caller.
 * @param id - Template id.
 * @throws {NotFoundError} When missing or not the caller's.
 * @throws {AppError} FORBIDDEN without the money permission.
 */
export async function deletePriceTemplate(
  deps: Pick<OrderQuoteDeps, "quotes">,
  ctx: AuthContext,
  id: string,
): Promise<void> {
  await assertMoney(deps, ctx);
  if (!(await deps.quotes.removeTemplate(ctx, id))) throw new NotFoundError("price template");
}

/**
 * The instant `months` months before another, for the look-back window.
 *
 * @param from - The instant to count back from.
 * @param months - Whole months.
 * @returns The earlier instant.
 */
function monthsBefore(from: Date, months: number): Date {
  const earlier = new Date(from);
  earlier.setUTCMonth(earlier.getUTCMonth() - months);
  return earlier;
}

/**
 * Lists what earlier orders of the same garment type sold for in the last 12 months (price, markup of its quote, month).
 * An order without a garment type has nothing to compare with.
 *
 * @param deps - Pricing ports.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @returns The similar orders, newest first.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 * @throws {AppError} FORBIDDEN without the money permission.
 */
export async function listSimilarPrices(
  deps: OrderQuoteDeps,
  ctx: AuthContext,
  orderId: string,
): Promise<SimilarPrice[]> {
  await assertMoney(deps, ctx);
  const order = await ownOrder(deps, ctx, orderId);
  if (!order.garmentType) return [];
  const rows = await deps.quotes.listSimilar(ctx, {
    garmentType: order.garmentType,
    excludeOrderId: orderId,
    since: monthsBefore(deps.clock.now(), SIMILAR_MONTHS),
  });
  return rows.map((row) => ({
    orderId: row.orderId,
    number: row.number,
    title: row.title,
    pricePiastres: row.pricePiastres,
    marginPercent: row.costPiastres === null ? null : markupPercent(row.pricePiastres, row.costPiastres),
    month: cairoDay(new Date(row.createdAt)).slice(0, MONTH_LENGTH),
  }));
}

/**
 * Lists delivered orders whose markup on cost was under 15%, lowest first.
 *
 * @param deps - Quote repository.
 * @param ctx - Verified caller.
 * @returns The orders sold too cheap.
 * @throws {AppError} FORBIDDEN without the money permission.
 */
export async function listLossOrders(
  deps: Pick<OrderQuoteDeps, "quotes">,
  ctx: AuthContext,
): Promise<LossOrder[]> {
  await assertMoney(deps, ctx);
  const rows = await deps.quotes.listDelivered(ctx);
  return rows
    .filter((row) => isMarkupBelow(row.pricePiastres, row.costPiastres, LOSS_MARGIN_PERCENT))
    .map((row) => ({ ...row, marginPercent: markupPercent(row.pricePiastres, row.costPiastres) ?? 0 }))
    .toSorted((a, b) => a.marginPercent - b.marginPercent || b.number - a.number);
}
