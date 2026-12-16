/** Pure view-models of the orders screens: stage colours, money and "late" derived from API data. */
import { ORDER_STAGES, type Order, type OrderStage } from "@tafsila/schemas";

/** Tailwind classes of one stage; written out in full so the class scanner finds them (colours are design tokens). */
export interface StageStyle {
  /** Top border colour of a board card. */
  readonly edge: string;
  /** Colour of a track segment. */
  readonly bar: string;
  /** Pill background and text. */
  readonly pill: string;
  /** Small dot. */
  readonly dot: string;
}

/** Classes per stage, from the `order-*` tokens. */
export const STAGE_STYLES: Readonly<Record<OrderStage, StageStyle>> = {
  waiting_deposit: {
    edge: "border-t-order-waiting",
    bar: "bg-order-waiting",
    pill: "bg-order-waiting-soft text-order-waiting-ink",
    dot: "bg-order-waiting",
  },
  measuring: {
    edge: "border-t-order-measuring",
    bar: "bg-order-measuring",
    pill: "bg-order-measuring-soft text-order-measuring-ink",
    dot: "bg-order-measuring",
  },
  sewing: {
    edge: "border-t-order-sewing",
    bar: "bg-order-sewing",
    pill: "bg-order-sewing-soft text-order-sewing-ink",
    dot: "bg-order-sewing",
  },
  fitting: {
    edge: "border-t-order-fitting",
    bar: "bg-order-fitting",
    pill: "bg-order-fitting-soft text-order-fitting-ink",
    dot: "bg-order-fitting",
  },
  ready: {
    edge: "border-t-order-ready",
    bar: "bg-order-ready",
    pill: "bg-order-ready-soft text-order-ready-ink",
    dot: "bg-order-ready",
  },
  delivered: {
    edge: "border-t-order-delivered",
    bar: "bg-order-delivered",
    pill: "bg-order-delivered-soft text-order-delivered-ink",
    dot: "bg-order-delivered",
  },
};

/**
 * Turns piastres into a plain number of pounds for an input (no currency sign).
 *
 * @param piastres - Whole piastres.
 * @returns "1250" or "1250.5".
 */
export function piastresToInput(piastres: number): string {
  return String(piastres / 100);
}

/**
 * Reads what the user typed as pounds (Arabic or Latin digits, "," or "." as the decimal mark) into piastres.
 *
 * @param text - Field text; empty means zero.
 * @returns Whole piastres, or null when it is not a non-negative amount with at most two decimals.
 */
export function parsePiastres(text: string): number | null {
  const latin = text
    .trim()
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace("٫", ".")
    .replace(",", ".");
  if (latin === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(latin)) return null;
  return Math.round(Number(latin) * 100);
}

/**
 * What is still owed on an order.
 *
 * @param order - The order.
 * @returns Price minus paid, in piastres (never negative).
 */
export function balanceOf(order: Pick<Order, "pricePiastres" | "paidPiastres">): number {
  return Math.max(0, order.pricePiastres - order.paidPiastres);
}

/**
 * Tells whether an order is late: it has a due date before today and is not yet delivered.
 *
 * @param order - The order.
 * @param today - Today as `YYYY-MM-DD`.
 * @returns True when late.
 */
export function isLate(order: Pick<Order, "dueDate" | "stage">, today: string): boolean {
  return order.dueDate !== null && order.stage !== "delivered" && order.dueDate < today;
}

/**
 * Today's date in the device's time zone as `YYYY-MM-DD`.
 *
 * @param now - The current time.
 * @returns The date text.
 */
export function todayText(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${String(now.getFullYear())}-${month}-${day}`;
}

/**
 * Groups orders by stage, keeping the order they came in (newest first); every stage has a list.
 *
 * @param orders - Orders of any stage.
 * @returns Stage to its orders.
 */
export function groupByStage(orders: readonly Order[]): Record<OrderStage, Order[]> {
  const groups = Object.fromEntries(ORDER_STAGES.map((stage) => [stage, [] as Order[]])) as Record<
    OrderStage,
    Order[]
  >;
  for (const order of orders) groups[order.stage].push(order);
  return groups;
}

/** Year used only if a date text is malformed (the API guarantees `YYYY-MM-DD`). */
const EPOCH_YEAR = 1970;

/**
 * Formats a due date (`YYYY-MM-DD`) as day and month in the page language.
 *
 * @param dueDate - Date text.
 * @param locale - "ar" or "en".
 * @returns For example "20 ديسمبر".
 */
export function formatDueDate(dueDate: string, locale: string): string {
  const [year, month, day] = dueDate.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(
    new Date(year ?? EPOCH_YEAR, (month ?? 1) - 1, day ?? 1),
  );
}

/**
 * Formats piastres as a number of pounds in the page language (the currency word comes from messages).
 *
 * @param piastres - Whole piastres.
 * @param locale - "ar" or "en".
 * @returns For example "1,250.5".
 */
export function formatPounds(piastres: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(piastres / 100);
}

/**
 * What remains to pay after a deposit, never below zero.
 *
 * @param price - Agreed price text as typed (pounds).
 * @param deposit - Deposit text as typed (pounds).
 * @returns Whole piastres, or null when the price is not a valid amount.
 */
export function remainingAfterDeposit(price: string, deposit: string): number | null {
  const total = parsePiastres(price);
  if (total === null || total === 0) return null;
  return Math.max(0, total - (parsePiastres(deposit) ?? 0));
}

/**
 * Tells whether an order matches a search: the order number (with or without `#`), the piece or the client's name.
 *
 * @param order - The order.
 * @param query - What the user typed.
 * @returns True for an empty query or a match.
 */
export function matchesSearch(order: Order, query: string): boolean {
  const needle = query.trim().toLowerCase().replace(/^#/, "");
  if (needle === "") return true;
  return [String(order.number), order.title, order.clientName, order.garmentType ?? ""].some((text) =>
    text.toLowerCase().includes(needle),
  );
}

/** One history entry as the stage track needs it. */
export interface StageEvent {
  /** What happened. */
  readonly kind: string;
  /** Stage the order moved to (null for events that do not move it). */
  readonly toStage: OrderStage | null;
  /** When, ISO with offset. */
  readonly at: string;
}

/**
 * The moment each stage was last entered, from the history (oldest first); a stage never entered has no date.
 *
 * @param events - The order's history.
 * @param deliveredAt - The order's delivery moment, used when the history lacks it.
 * @returns Stage to ISO moment.
 */
export function stageDates(
  events: readonly StageEvent[],
  deliveredAt: string | null,
): Partial<Record<OrderStage, string>> {
  const dates: Partial<Record<OrderStage, string>> = {};
  for (const event of events) {
    if ((event.kind === "stage" || event.kind === "created") && event.toStage !== null) {
      dates[event.toStage] = event.at;
    }
  }
  if (deliveredAt !== null) dates.delivered ??= deliveredAt;
  return dates;
}
