/** Pure helpers of the pricing screen's draft: cost lines as typed, their conversion to the API input and the price they make (the maths is `priceQuote`, shared with the API). */
import {
  quoteLineInputSchema,
  type OrderQuote,
  type QuoteLine,
  type QuoteLineInput,
  type SaveOrderQuoteInput,
} from "@tafsila/schemas";
import { priceQuote, type PriceQuote } from "@tafsila/utils";
import { parsePiastres, piastresToInput } from "@/entities/order";

/** The kinds a workshop enters (overhead is computed). */
export type InputKind = QuoteLineInput["kind"];

/** Milli-units in a unit, to read "3.5" as 3500. */
const MILLI = 1000;
/** Margin the slider reaches; the number box goes up to the API's limit. */
export const SLIDER_MAX_PERCENT = 200;
/** Step of the slider and of its keyboard control. */
export const SLIDER_STEP_PERCENT = 5;
/** Starting margin of a prefill (ADR-446). */
export const DEFAULT_MARGIN_PERCENT = 50;

/** One cost line as the user sees and types it: quantity in units and unit cost in pounds, both as text. */
export interface DraftLine {
  /** Local key for React (never sent). */
  readonly id: string;
  /** Kind of cost. */
  readonly kind: InputKind;
  /** Free note, "" when none. */
  readonly label: string;
  /** Quantity in metres, hours or pieces, as typed. */
  readonly quantity: string;
  /** Unit cost in pounds, as typed. */
  readonly unit: string;
}

/** The whole draft of the screen. */
export interface PricingDraft {
  /** The cost lines. */
  readonly lines: readonly DraftLine[];
  /** Markup on cost, a whole percent. */
  readonly margin: number;
  /** True when the price is taken rounded to the nearest 50 EGP. */
  readonly rounded: boolean;
}

/** Counter that gives every new line a local key. */
let lineCounter = 0;

/**
 * Gives a local key to a new line.
 *
 * @returns A key unique in this page.
 */
function nextId(): string {
  lineCounter += 1;
  return `line-${lineCounter}`;
}

/**
 * Reads a quantity typed as units (Arabic or Latin digits, "," or "." as the mark, up to three decimals) into milli-units.
 *
 * @param text - The field text.
 * @returns Whole milli-units, or null when it is empty or not a quantity.
 */
export function parseQuantityMilli(text: string): number | null {
  const latin = text
    .trim()
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace("٫", ".")
    .replace(",", ".");
  if (!/^\d+(\.\d{1,3})?$/.test(latin)) return null;
  return Math.round(Number(latin) * MILLI);
}

/**
 * Turns an API line (or a template line) into a draft line.
 *
 * @param line - Kind, label, quantity and unit cost in piastres (a null unit cost counts as 0).
 * @returns The draft line.
 */
function draftLine(line: {
  readonly kind: QuoteLine["kind"];
  readonly label?: string | null;
  readonly quantityMilli: number;
  readonly unitPiastres: number | null;
}): DraftLine {
  return {
    id: nextId(),
    kind: line.kind === "overhead" ? "outsourced" : line.kind,
    label: line.label ?? "",
    quantity: String(line.quantityMilli / MILLI),
    unit: piastresToInput(line.unitPiastres ?? 0),
  };
}

/**
 * The draft a loaded quote starts from: its entered lines (the overhead line is computed, so it is left out) and its margin.
 *
 * @param quote - The quote the API answered (saved or a prefill).
 * @returns The draft.
 */
export function draftFromQuote(quote: OrderQuote): PricingDraft {
  const rounded =
    quote.saved &&
    quote.finalPiastres === quote.roundedPiastres &&
    quote.roundedPiastres !== quote.suggestedPiastres;
  return {
    lines: quote.lines.filter((line) => line.kind !== "overhead").map(draftLine),
    margin: quote.marginPercent,
    rounded,
  };
}

/**
 * The lines of a template as draft lines.
 *
 * @param lines - Template lines.
 * @returns Draft lines with fresh keys.
 */
export function linesFromTemplate(lines: readonly QuoteLineInput[]): DraftLine[] {
  return lines.map(draftLine);
}

/**
 * An empty line of a kind.
 *
 * @param kind - Kind of cost.
 * @returns The line, with a quantity of 1.
 */
export function emptyLine(kind: InputKind): DraftLine {
  return { id: nextId(), kind, label: "", quantity: "1", unit: "0" };
}

/**
 * Reads the lines into API inputs.
 *
 * @param lines - Draft lines.
 * @returns The inputs, or null when any quantity or unit cost is not a valid amount.
 */
export function toLineInputs(lines: readonly DraftLine[]): QuoteLineInput[] | null {
  const parsed: QuoteLineInput[] = [];
  for (const line of lines) {
    const quantityMilli = parseQuantityMilli(line.quantity);
    const unitPiastres = parsePiastres(line.unit);
    if (quantityMilli === null || unitPiastres === null) return null;
    const result = quoteLineInputSchema.safeParse({
      kind: line.kind,
      label: line.label.trim() === "" ? null : line.label.trim(),
      quantityMilli,
      unitPiastres,
    });
    if (!result.success) return null;
    parsed.push(result.data);
  }
  return parsed;
}

/** The price the draft makes. */
export interface DraftPrice {
  /** What `priceQuote` answered (lines with totals, then overhead). */
  readonly quote: PriceQuote;
  /** The price to set: the suggestion, or the suggestion rounded to 50 EGP. */
  readonly finalPiastres: number;
  /** Final price minus cost, in piastres. */
  readonly profitPiastres: number;
}

/**
 * Prices the draft with the same pure function the API uses.
 *
 * @param draft - The draft.
 * @param overheadPercent - Overhead as a whole percent of the other lines.
 * @returns The price, or null when a line is not a valid amount.
 */
export function priceDraft(draft: PricingDraft, overheadPercent: number): DraftPrice | null {
  const inputs = toLineInputs(draft.lines);
  if (inputs === null) return null;
  const quote = priceQuote(inputs, null, overheadPercent, draft.margin);
  const finalPiastres = draft.rounded ? quote.roundedPiastres : quote.suggestedPiastres;
  return { quote, finalPiastres, profitPiastres: finalPiastres - quote.costPiastres };
}

/**
 * The body of PUT /orders/{id}/quote for a draft.
 *
 * @param draft - The draft.
 * @param overheadPercent - Overhead percent of the loaded quote.
 * @returns The body, or null when a line is invalid.
 */
export function toSaveInput(draft: PricingDraft, overheadPercent: number): SaveOrderQuoteInput | null {
  const lines = toLineInputs(draft.lines);
  if (lines === null) return null;
  return { lines, marginPercent: draft.margin, overheadPercent, rounding: draft.rounded ? "50" : "none" };
}

/**
 * Keeps a margin inside what the API accepts.
 *
 * @param value - A number from a box or a slider.
 * @param max - The largest margin allowed.
 * @returns A whole percent from 0 to `max`.
 */
export function clampMargin(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.round(value)));
}
