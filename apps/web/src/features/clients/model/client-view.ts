/** Pure view-models of the clients screens: what a list row and the profile card show, derived from API data. */
import { MEASUREMENTS_STALE_DAYS, type Client, type MeasurementSet, type OrderStage } from "@tafsila/schemas";
import { formatEgyptianMobile } from "@tafsila/utils";
import { formatMonthYear, formatRelativeTime, type DateLocale } from "@/shared/format";

/** How fresh the newest measurements are: never taken, recent, or older than {@link MEASUREMENTS_STALE_DAYS} days. */
export type MeasuredState = "never" | "recent" | "old";

/** The "last measured" cell: its state and, when she was measured, how long ago. */
export interface LastMeasured {
  /** Freshness of the newest set. */
  readonly state: MeasuredState;
  /** Relative time such as "2 weeks ago"; empty when never measured. */
  readonly when: string;
}

/** The newest order of a client as the list shows it. */
export interface LastOrderView {
  /** Piece title. */
  readonly title: string;
  /** Stage, for the coloured dot. */
  readonly stage: OrderStage;
}

/** One row of the clients list. */
export interface ClientRowView {
  /** Client id (used for the link). */
  readonly id: string;
  /** Full name. */
  readonly name: string;
  /** Letter shown in the round avatar. */
  readonly initial: string;
  /** Phone grouped for reading, or null when unknown. */
  readonly phone: string | null;
  /** Area (neighbourhood or city), or null. */
  readonly area: string | null;
  /** Newest order, or null when she has none. */
  readonly lastOrder: LastOrderView | null;
  /** Number of her orders. */
  readonly ordersCount: number;
  /** Freshness of her newest measurements. */
  readonly lastMeasured: LastMeasured;
  /** What she still owes, in piastres. */
  readonly balancePiastres: number;
  /** True when one of her orders is late (the pill takes the late colours). */
  readonly overdue: boolean;
}

/** What the profile side card shows. */
export interface ClientProfileView {
  /** Client id. */
  readonly id: string;
  /** Full name. */
  readonly name: string;
  /** Letter shown in the round avatar. */
  readonly initial: string;
  /** Notes, or null when there are none. */
  readonly notes: string | null;
  /** Month and year she was added, for "client since March 2026". */
  readonly since: string;
  /** Phone grouped for reading, or null. */
  readonly phone: string | null;
  /** Area, or null. */
  readonly area: string | null;
  /** Tags, in the order saved. */
  readonly tags: readonly string[];
}

/**
 * Takes the first letter of the first word, uppercased for Latin names (Arabic letters have no case).
 *
 * @param name - Full name.
 * @returns One character, or an empty string for an empty name.
 */
export function initialOf(name: string): string {
  const first = Array.from(name.trim())[0];
  return first ? first.toLocaleUpperCase() : "";
}

/** Milliseconds in a day. */
const DAY_MS = 86_400_000;

/**
 * Tells how fresh a client's newest measurements are.
 *
 * @param lastMeasurementAt - ISO time of the newest set, or null.
 * @param now - The current time.
 * @param locale - App language.
 * @returns "never" without sets, "old" beyond the stale limit, otherwise "recent"; with the relative time.
 */
export function toLastMeasured(
  lastMeasurementAt: string | null,
  now: Date,
  locale: DateLocale,
): LastMeasured {
  if (lastMeasurementAt === null) return { state: "never", when: "" };
  const at = new Date(lastMeasurementAt);
  const old = now.getTime() - at.getTime() > MEASUREMENTS_STALE_DAYS * DAY_MS;
  return { state: old ? "old" : "recent", when: formatRelativeTime(at, now, locale) };
}

/**
 * Maps a client to a list row.
 *
 * @param client - Client from the API.
 * @param now - The current time.
 * @param locale - App language.
 * @returns The row view.
 */
export function toClientRow(client: Client, now: Date, locale: DateLocale): ClientRowView {
  return {
    id: client.id,
    name: client.name,
    initial: initialOf(client.name),
    phone: client.phone === null ? null : formatEgyptianMobile(client.phone),
    area: client.area,
    lastOrder: client.summary.lastOrder,
    ordersCount: client.summary.ordersCount,
    lastMeasured: toLastMeasured(client.summary.lastMeasurementAt, now, locale),
    balancePiastres: client.summary.balancePiastres,
    overdue: client.summary.overdue,
  };
}

/**
 * Maps a client to the profile card.
 *
 * @param client - Client from the API.
 * @param locale - App language.
 * @returns The profile view.
 */
export function toClientProfileView(client: Client, locale: DateLocale): ClientProfileView {
  return {
    id: client.id,
    name: client.name,
    initial: initialOf(client.name),
    notes: client.notes,
    since: formatMonthYear(new Date(client.createdAt), locale),
    phone: client.phone === null ? null : formatEgyptianMobile(client.phone),
    area: client.area,
    tags: client.tags,
  };
}

/** One measurement set as a card needs it (the values come from `measurement-summary.ts`). */
export interface MeasurementSetView {
  /** Set id (used for the link). */
  readonly id: string;
  /** Label such as "Summer 2026". */
  readonly label: string;
  /** Size the set started from, or null for custom measurements. */
  readonly sizeLabel: string | null;
  /** How long ago it was saved. */
  readonly when: string;
}

/**
 * Maps a measurement set to the card data.
 *
 * @param set - Set from the API.
 * @param now - The current time.
 * @param locale - App language.
 * @returns The card view.
 */
export function toMeasurementSetView(set: MeasurementSet, now: Date, locale: DateLocale): MeasurementSetView {
  return {
    id: set.id,
    label: set.label,
    sizeLabel: set.sizeLabel,
    when: formatRelativeTime(new Date(set.createdAt), now, locale),
  };
}
