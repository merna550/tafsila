/** Row helpers of the in-memory order repository: building, showing, filtering and sorting order rows like the database does. */
import type { CreateOrderInput, ListOrdersQuery, Order, OrderStage } from "@tafsila/schemas";
import { cairoDay } from "../../domain/cairo-day";
import { DEFAULT_RECEIVER, DEPOSIT_METHOD, DEPOSIT_NOTE } from "../../domain/order-deposit";
import { orderNumberOf } from "../../domain/order-search";
import type { MemoryStore, OrderEventRow, OrderPaymentRow, OrderRow } from "./memory-store";

/**
 * A link as the API shows it: a deleted design, version or set reads as null (ON DELETE SET NULL).
 *
 * @param exists - Whether the target still exists.
 * @param id - The stored link.
 * @returns The link or null.
 */
const liveLink = (exists: boolean, id: string | null): string | null => (exists ? id : null);

/**
 * When the order was last moved to delivered, while it is delivered.
 *
 * @param store - Shared fake database.
 * @param row - Stored row.
 * @returns ISO time or null.
 */
function deliveredAtOf(store: MemoryStore, row: OrderRow): string | null {
  if (row.stage !== "delivered") return null;
  const moves = store.orderEvents.filter(
    (event) => event.orderId === row.id && event.kind === "stage" && event.toStage === "delivered",
  );
  return moves.at(-1)?.at ?? null;
}

/**
 * The state of the order's live approval link, or null when it has none (a superseded link is not live).
 *
 * @param store - Shared fake database.
 * @param row - Stored row.
 * @returns The link status or null.
 */
function approvalStatusOf(store: MemoryStore, row: OrderRow): Order["approvalStatus"] {
  const live = store.orderApprovals.find((a) => a.orderId === row.id && a.status !== "superseded");
  return (live?.status as Order["approvalStatus"]) ?? null;
}

/**
 * Joins the client name and derived fields onto a stored row and drops the owner.
 *
 * @param store - Shared fake database.
 * @param row - Stored row.
 * @returns The public order.
 */
export function toOrder(store: MemoryStore, row: OrderRow): Order {
  return {
    id: row.id,
    clientId: row.clientId,
    number: row.number,
    title: row.title,
    stage: row.stage,
    pricePiastres: row.pricePiastres,
    paidPiastres: row.paidPiastres,
    dueDate: row.dueDate,
    notes: row.notes,
    garmentType: row.garmentType,
    fabricNote: row.fabricNote,
    fabricItemId: liveLink(
      store.stockItems.some((item) => item.id === row.fabricItemId),
      row.fabricItemId,
    ),
    liningNote: row.liningNote,
    liningItemId: liveLink(
      store.stockItems.some((item) => item.id === row.liningItemId),
      row.liningItemId,
    ),
    nextAppointment: row.nextAppointment,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    clientName: store.clients.find((c) => c.id === row.clientId)?.name ?? "",
    designId: liveLink(
      store.designs.some((d) => d.id === row.designId),
      row.designId,
    ),
    patternVersionId: liveLink(
      store.versions.some((v) => v.id === row.patternVersionId),
      row.patternVersionId,
    ),
    measurementSetId: liveLink(
      store.sets.some((s) => s.id === row.measurementSetId),
      row.measurementSetId,
    ),
    deliveredAt: deliveredAtOf(store, row),
    approvalStatus: approvalStatusOf(store, row),
  };
}

/**
 * The optional text fields of a new order, null when omitted.
 *
 * @param input - Validated fields.
 * @returns The stored values.
 */
function optionalTexts(
  input: CreateOrderInput,
): Pick<OrderRow, "dueDate" | "notes" | "garmentType" | "fabricNote" | "liningNote"> {
  return {
    dueDate: input.dueDate ?? null,
    notes: input.notes ?? null,
    garmentType: input.garmentType ?? null,
    fabricNote: input.fabricNote ?? null,
    liningNote: input.liningNote ?? null,
  };
}

/**
 * The optional links of a new order (stock items, appointment, design, version, set), null when omitted.
 *
 * @param input - Validated fields.
 * @returns The stored values.
 */
function optionalLinks(
  input: CreateOrderInput,
): Pick<
  OrderRow,
  "fabricItemId" | "liningItemId" | "nextAppointment" | "designId" | "patternVersionId" | "measurementSetId"
> {
  return {
    fabricItemId: input.fabricItemId ?? null,
    liningItemId: input.liningItemId ?? null,
    nextAppointment: input.nextAppointment ?? null,
    designId: input.designId ?? null,
    patternVersionId: input.patternVersionId ?? null,
    measurementSetId: input.measurementSetId ?? null,
  };
}

/**
 * Builds the stored row of a new order (the number comes from the caller's counter).
 *
 * @param base - Id, owner, number and creation time.
 * @param input - Validated fields.
 * @returns A row in the first stage.
 */
export function newOrderRow(
  base: Pick<OrderRow, "id" | "ownerId" | "number" | "createdAt">,
  input: CreateOrderInput,
): OrderRow {
  return {
    ...base,
    clientId: input.clientId,
    title: input.title,
    stage: "waiting_deposit",
    pricePiastres: input.pricePiastres,
    paidPiastres: input.paidPiastres,
    ...optionalTexts(input),
    ...optionalLinks(input),
    updatedAt: base.createdAt,
  };
}

/**
 * Whether a row matches the text search (title, client name, or the order number when the text is digits).
 *
 * @param store - Shared fake database.
 * @param row - Stored row.
 * @param q - Search text.
 * @returns True when it matches.
 */
function matchesText(store: MemoryStore, row: OrderRow, q: string): boolean {
  const needle = q.toLowerCase();
  const clientName = store.clients.find((c) => c.id === row.clientId)?.name ?? "";
  return (
    row.title.toLowerCase().includes(needle) ||
    clientName.toLowerCase().includes(needle) ||
    orderNumberOf(q) === row.number
  );
}

/**
 * Whether a row passes every list filter.
 *
 * @param store - Shared fake database.
 * @param row - Stored row.
 * @param query - The list query.
 * @returns True when it should be listed.
 */
export function matchesQuery(store: MemoryStore, row: OrderRow, query: ListOrdersQuery): boolean {
  const { stage, clientId, q, appointmentOn } = query;
  const onDay =
    !appointmentOn ||
    (row.nextAppointment !== null && cairoDay(new Date(row.nextAppointment.at)) === appointmentOn);
  return (
    (!stage || row.stage === stage) &&
    (!clientId || row.clientId === clientId) &&
    (!q || matchesText(store, row, q)) &&
    onDay
  );
}

/**
 * The appointment moment of a row, in milliseconds.
 *
 * @param row - Stored row.
 * @returns The time, or NaN without an appointment.
 */
function appointmentTime(row: OrderRow): number {
  return Date.parse(row.nextAppointment?.at ?? "");
}

/**
 * Sorts rows by appointment time, soonest first (the order of the day list).
 *
 * @param rows - Rows that all have an appointment.
 * @returns A new sorted array.
 */
export function byAppointment(rows: readonly OrderRow[]): OrderRow[] {
  return [...rows].sort((a, b) => appointmentTime(a) - appointmentTime(b) || a.id.localeCompare(b.id));
}

/**
 * Builds a history row, like the database trigger does: `created` without a previous stage, `stage` with one.
 *
 * @param row - The order it belongs to.
 * @param meta - Event id, caller and time.
 * @param stages - From and to stage (from is null for `created`).
 * @returns The history row.
 */
export function eventRow(
  row: OrderRow,
  meta: { readonly id: string; readonly actorId: string; readonly at: string },
  stages: { readonly from: OrderStage | null; readonly to: OrderStage },
): OrderEventRow {
  return {
    id: meta.id,
    orderId: row.id,
    ownerId: row.ownerId,
    kind: stages.from ? "stage" : "created",
    fromStage: stages.from,
    toStage: stages.to,
    actorId: meta.actorId,
    data: {},
    at: meta.at,
  };
}

/**
 * Builds a `price` history row, like the database trigger does: the old and the new price.
 *
 * @param row - The order it belongs to (already holding the new price).
 * @param meta - Event id, caller and time.
 * @param from - The price before the change.
 * @returns The history row.
 */
export function priceEventRow(
  row: OrderRow,
  meta: { readonly id: string; readonly actorId: string; readonly at: string },
  from: number,
): OrderEventRow {
  return {
    id: meta.id,
    orderId: row.id,
    ownerId: row.ownerId,
    kind: "price",
    fromStage: null,
    toStage: null,
    actorId: meta.actorId,
    data: { fromPiastres: from, toPiastres: row.pricePiastres },
    at: meta.at,
  };
}

/**
 * Deletes an order and everything that hangs on it (history, payments, quote), like the database cascade.
 *
 * @param store - Shared fake database.
 * @param row - The order to delete.
 */
export function removeOrderRows(store: MemoryStore, row: OrderRow): void {
  store.orders = store.orders.filter((existing) => existing !== row);
  store.orderEvents = store.orderEvents.filter((event) => event.orderId !== row.id);
  store.orderPayments = store.orderPayments.filter((payment) => payment.orderId !== row.id);
  store.orderQuotes = store.orderQuotes.filter((quote) => quote.orderId !== row.id);
  store.fitCorrections = store.fitCorrections.filter((fit) => fit.orderId !== row.id);
  store.fitPhotoPaths.delete(row.id);
  store.portfolioItems = store.portfolioItems.map((item) =>
    item.orderId === row.id ? { ...item, orderId: null } : item,
  );
}

/**
 * Appends the history rows an edit causes, like the database trigger: a `stage` row when the stage moved and a `price`
 * row when the price changed.
 *
 * @param store - Shared fake database.
 * @param change - The row before and after.
 * @param meta - Event id source, caller and time.
 */
export function logOrderChanges(
  store: MemoryStore,
  change: { readonly before: OrderRow; readonly after: OrderRow },
  meta: { readonly newId: () => string; readonly actorId: string; readonly at: string },
): void {
  const { before, after } = change;
  /**
   * A fresh event stamp.
   *
   * @returns Id, caller and time of the next row.
   */
  const stamp = () => ({ id: meta.newId(), actorId: meta.actorId, at: meta.at });
  if (after.stage !== before.stage) {
    store.orderEvents.push(eventRow(after, stamp(), { from: before.stage, to: after.stage }));
  }
  if (after.pricePiastres !== before.pricePiastres) {
    store.orderEvents.push(priceEventRow(after, stamp(), before.pricePiastres));
  }
}

/**
 * Builds a `message` history row: the template name only, never the text.
 *
 * @param row - The order it belongs to.
 * @param meta - Event id, caller and time.
 * @param template - Which ready message was opened.
 * @returns The history row.
 */
export function messageEventRow(
  row: OrderRow,
  meta: { readonly id: string; readonly actorId: string; readonly at: string },
  template: string,
): OrderEventRow {
  return {
    id: meta.id,
    orderId: row.id,
    ownerId: row.ownerId,
    kind: "message",
    fromStage: null,
    toStage: null,
    actorId: meta.actorId,
    data: { template },
    at: meta.at,
  };
}

/**
 * Builds the history row of a payment, like the database trigger: `payment` when added, `payment_void` when voided.
 *
 * @param payment - The payment that was added or voided.
 * @param meta - Event id, caller and time.
 * @returns The history row.
 */
export function paymentEventRow(
  payment: OrderPaymentRow,
  meta: { readonly id: string; readonly actorId: string; readonly at: string },
): OrderEventRow {
  const voided = payment.voidedAt !== null;
  return {
    id: meta.id,
    orderId: payment.orderId,
    ownerId: payment.ownerId,
    kind: voided ? "payment_void" : "payment",
    fromStage: null,
    toStage: null,
    actorId: meta.actorId,
    data: voided
      ? { paymentId: payment.id, amountPiastres: payment.amountPiastres, reason: payment.voidReason }
      : { paymentId: payment.id, amountPiastres: payment.amountPiastres, method: payment.method },
    at: meta.at,
  };
}

/**
 * The sum of the live payments of an order, which is its paid amount.
 *
 * @param store - Shared fake database.
 * @param orderId - Order id.
 * @returns Piastres.
 */
export function livePaymentsTotal(store: MemoryStore, orderId: string): number {
  return store.orderPayments
    .filter((payment) => payment.orderId === orderId && payment.voidedAt === null)
    .reduce((sum, payment) => sum + payment.amountPiastres, 0);
}

/**
 * Stores the payment (cash, receiver = the account name) and its history row that a deposit becomes when an order is created.
 *
 * @param store - Shared fake database.
 * @param order - The new order row; its paid amount is the deposit.
 * @param meta - Ids of the payment and the event, and the time.
 */
export function recordDeposit(
  store: MemoryStore,
  order: OrderRow,
  meta: { readonly paymentId: string; readonly eventId: string; readonly at: string },
): void {
  const payment: OrderPaymentRow = {
    id: meta.paymentId,
    orderId: order.id,
    ownerId: order.ownerId,
    amountPiastres: order.paidPiastres,
    method: DEPOSIT_METHOD,
    paidOn: cairoDay(new Date(meta.at)),
    receivedBy: store.profiles.get(order.ownerId)?.name || DEFAULT_RECEIVER,
    note: DEPOSIT_NOTE,
    voidedAt: null,
    voidReason: null,
    createdAt: meta.at,
  };
  store.orderPayments.push(payment);
  store.orderEvents.push(paymentEventRow(payment, { id: meta.eventId, actorId: order.ownerId, at: meta.at }));
}
