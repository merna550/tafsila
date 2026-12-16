/** Price of a piece from its cost build-up (SRS FR-WS-23): integer maths only, quantities in milli-units. */

/** The cost lines of a quote. `overhead` is always computed from the others, never entered. */
export const PRICE_LINE_KINDS = [
  "main_fabric",
  "lining",
  "accessories",
  "outsourced",
  "labour",
  "overhead",
] as const;

/** One cost line kind. */
export type PriceLineKind = (typeof PRICE_LINE_KINDS)[number];

/** Milli-units in one unit: quantities are whole thousandths (1500 = 1.5 metres or 1.5 hours). */
export const MILLI = 1000;

/** Divisor of a percent, and half of it for rounding half up. */
const PERCENT = 100;
const HALF_PERCENT = 50;

/** Piastres in 50 EGP, the step a price is offered rounded to. */
export const FIFTY_EGP_PIASTRES = 5000;

/** A cost line as entered. A labour line without a unit cost takes the workshop's hourly rate. */
export interface PriceLineInput {
  readonly kind: Exclude<PriceLineKind, "overhead">;
  /** Thousandths of a metre, an hour or a piece. */
  readonly quantityMilli: number;
  /** Piastres per whole unit; null for a labour line means the hourly rate. */
  readonly unitPiastres: number | null;
}

/** A cost line with its total. */
export interface PricedLine {
  readonly kind: PriceLineKind;
  readonly quantityMilli: number;
  readonly unitPiastres: number;
  readonly totalPiastres: number;
}

/** The result of pricing a quote. */
export interface PriceQuote {
  /** The entered lines with totals, then the overhead line. */
  readonly lines: PricedLine[];
  /** Sum of every line, overhead included. */
  readonly costPiastres: number;
  /** Cost plus the markup, rounded half up to a piastre. */
  readonly suggestedPiastres: number;
  /** The suggestion rounded to the nearest 50 EGP. */
  readonly roundedPiastres: number;
}

/**
 * Total of one line: quantity x unit cost, rounded half up to a whole piastre.
 *
 * @param quantityMilli - Thousandths of a unit.
 * @param unitPiastres - Piastres per whole unit.
 * @returns Whole piastres.
 */
export function lineTotalPiastres(quantityMilli: number, unitPiastres: number): number {
  return Math.floor((quantityMilli * unitPiastres + MILLI / 2) / MILLI);
}

/**
 * Applies a markup on cost: suggested = cost x (1 + margin / 100), rounded half up to a piastre.
 *
 * @param costPiastres - Cost in piastres.
 * @param marginPercent - Markup on cost, a whole percent.
 * @returns Whole piastres.
 */
export function suggestedPiastres(costPiastres: number, marginPercent: number): number {
  return Math.floor((costPiastres * (PERCENT + marginPercent) + HALF_PERCENT) / PERCENT);
}

/**
 * Rounds a price to the nearest 50 EGP (half up).
 *
 * @param piastres - A price in piastres.
 * @returns A multiple of 5000 piastres.
 */
export function roundToNearest50Egp(piastres: number): number {
  return Math.floor((piastres + FIFTY_EGP_PIASTRES / 2) / FIFTY_EGP_PIASTRES) * FIFTY_EGP_PIASTRES;
}

/**
 * Prices a quote: totals each line, adds overhead as a percent of the other lines, then the markup on the cost.
 *
 * @param lines - Cost lines as entered.
 * @param hourlyRatePiastres - The workshop's hourly rate, used by a labour line without a unit cost (null counts as 0).
 * @param overheadPercent - Overhead as a whole percent of the other lines.
 * @param marginPercent - Markup on cost, a whole percent (80 turns 4,350 EGP into 7,830 EGP).
 * @returns The priced lines, the cost, the suggested price and the 50 EGP rounding of it.
 * @example
 * priceQuote([{ kind: "labour", quantityMilli: 10000, unitPiastres: 43500 }], null, 0, 80).suggestedPiastres; // 783000
 */
export function priceQuote(
  lines: readonly PriceLineInput[],
  hourlyRatePiastres: number | null,
  overheadPercent: number,
  marginPercent: number,
): PriceQuote {
  const priced: PricedLine[] = lines.map((line) => {
    const unitPiastres = line.unitPiastres ?? (line.kind === "labour" ? (hourlyRatePiastres ?? 0) : 0);
    return {
      kind: line.kind,
      quantityMilli: line.quantityMilli,
      unitPiastres,
      totalPiastres: lineTotalPiastres(line.quantityMilli, unitPiastres),
    };
  });
  const base = priced.reduce((sum, line) => sum + line.totalPiastres, 0);
  const overhead = Math.floor((base * overheadPercent + HALF_PERCENT) / PERCENT);
  const all: PricedLine[] = [
    ...priced,
    { kind: "overhead", quantityMilli: MILLI, unitPiastres: overhead, totalPiastres: overhead },
  ];
  const costPiastres = base + overhead;
  const suggested = suggestedPiastres(costPiastres, marginPercent);
  return {
    lines: all,
    costPiastres,
    suggestedPiastres: suggested,
    roundedPiastres: roundToNearest50Egp(suggested),
  };
}

/**
 * The markup a price makes on its cost, a whole percent (rounded half up); the board's margin is a markup, not a share of the price.
 *
 * @param pricePiastres - Final price.
 * @param costPiastres - Cost.
 * @returns The markup percent, or null when the cost is 0 (no markup can be told).
 */
export function markupPercent(pricePiastres: number, costPiastres: number): number | null {
  if (costPiastres <= 0) return null;
  return Math.floor(((pricePiastres - costPiastres) * PERCENT * 2 + costPiastres) / (costPiastres * 2));
}

/**
 * Whether a price earns less than a markup on its cost, compared exactly with integers.
 *
 * @param pricePiastres - Final price.
 * @param costPiastres - Cost (above 0).
 * @param thresholdPercent - The least markup wanted.
 * @returns True when (price - cost) / cost is below the threshold.
 */
export function isMarkupBelow(
  pricePiastres: number,
  costPiastres: number,
  thresholdPercent: number,
): boolean {
  return costPiastres > 0 && (pricePiastres - costPiastres) * PERCENT < thresholdPercent * costPiastres;
}
