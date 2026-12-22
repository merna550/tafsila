/** Pure model of the approval timeline: the order's events and the live link become the rows the screen draws (FR-WS-20). */
import type { OrderApprovalState, OrderEvent } from "@tafsila/schemas";

/** What a row says happened. */
export type TimelineKind = "sent" | "opened" | "note" | "approved" | "change" | "waiting";

/** A before/after pair of a change request. */
export interface Difference<T> {
  readonly from: T;
  readonly to: T;
}

/** One row of the timeline. */
export interface TimelineRow {
  /** Stable key. */
  readonly key: string;
  /** What the row is. */
  readonly kind: TimelineKind;
  /** ISO time of the event; null for the "waiting" row (it is "now"). */
  readonly at: string | null;
  /** The client's note text, on the note row of the live link. */
  readonly note?: string;
  /** The reason of a change request. */
  readonly reason?: string;
  /** Price before and after a change request, in piastres. */
  readonly price?: Difference<number>;
  /** Delivery day before and after a change request (`null` when there was none). */
  readonly due?: Difference<string | null>;
  /** Other fields a change request touched. */
  readonly touched?: readonly ("fabric" | "lining" | "version")[];
}

/** Event kind to row kind. */
const KIND_OF: Partial<Record<OrderEvent["kind"], TimelineKind>> = {
  approval_sent: "sent",
  approval_opened: "opened",
  approval_note: "note",
  approval_approved: "approved",
  change_request: "change",
};

/** Order of rows that share one moment: the change request comes before the link it made. */
const RANK: Record<TimelineKind, number> = {
  change: 0,
  sent: 1,
  opened: 2,
  note: 3,
  approved: 4,
  waiting: 5,
};

/**
 * Reads a `{ from, to }` pair out of an event's data.
 *
 * @param value - The stored value.
 * @returns The pair, or undefined when it is not one.
 */
function pairOf(value: unknown): Difference<unknown> | undefined {
  if (typeof value !== "object" || value === null || !("from" in value) || !("to" in value)) return undefined;
  return { from: value.from, to: value.to };
}

/**
 * Builds the row of a change request from its data: the reason and only the differences it logged.
 *
 * @param event - A `change_request` event.
 * @returns The row.
 */
function changeRow(event: OrderEvent): TimelineRow {
  const { reason, price, dueDate, fabric, lining, version } = event.data;
  const priceDiff = pairOf(price);
  const dueDiff = pairOf(dueDate);
  const touched = (
    [
      [fabric, "fabric"],
      [lining, "lining"],
      [version, "version"],
    ] as const
  ).flatMap(([flag, name]) => (flag === true ? [name] : []));
  return {
    key: event.id,
    kind: "change",
    at: event.at,
    reason: typeof reason === "string" ? reason : undefined,
    price:
      typeof priceDiff?.from === "number" && typeof priceDiff.to === "number"
        ? { from: priceDiff.from, to: priceDiff.to }
        : undefined,
    due: dueDiff
      ? {
          from: typeof dueDiff.from === "string" ? dueDiff.from : null,
          to: typeof dueDiff.to === "string" ? dueDiff.to : null,
        }
      : undefined,
    touched: touched.length > 0 ? touched : undefined,
  };
}

/**
 * Builds the timeline. Only the live link's own steps are shown (the steps of an older, superseded link are history that
 * the change requests already explain); every change request stays. The note text comes from the live link. While the link
 * is not approved a last "waiting" row says so; a step that never happened is simply absent, never an error.
 *
 * @param events - The order's history, any order.
 * @param approval - The live link, or null when the order has none.
 * @returns The rows, oldest first.
 */
export function buildTimeline(
  events: readonly OrderEvent[],
  approval: OrderApprovalState | null,
): TimelineRow[] {
  if (!approval) return [];
  const relevant = events
    .filter((event) => KIND_OF[event.kind] !== undefined)
    .toSorted(
      (a, b) => a.at.localeCompare(b.at) || RANK[KIND_OF[a.kind] ?? "sent"] - RANK[KIND_OF[b.kind] ?? "sent"],
    );
  const sentTimes = relevant.filter((event) => event.kind === "approval_sent").map((event) => event.at);
  const liveSince = sentTimes.at(-1) ?? "";
  const lastNoteId = relevant.findLast(
    (event) => event.kind === "approval_note" && event.at >= liveSince,
  )?.id;
  const rows = relevant.flatMap((event): TimelineRow[] => {
    if (event.kind === "change_request") return [changeRow(event)];
    if (event.at < liveSince) return [];
    const kind = KIND_OF[event.kind];
    if (!kind) return [];
    const note = event.id === lastNoteId && approval.note ? approval.note : undefined;
    return [{ key: event.id, kind, at: event.at, note }];
  });
  return approval.status === "approved" ? rows : [...rows, { key: "waiting", kind: "waiting", at: null }];
}
