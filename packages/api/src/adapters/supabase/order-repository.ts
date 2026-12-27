/** Drizzle order repository: every query runs as the user through withUser, so RLS decides what is visible. */
import type {
  CreateOrderInput,
  ListOrdersQuery,
  Order,
  OrderAppointment,
  OrderEvent,
  OrderMessageInput,
  Page,
} from "@tafsila/schemas";
import { and, asc, desc, eq, getTableColumns, ilike, or, sql, type SQL } from "drizzle-orm";
import { DEFAULT_RECEIVER, DEPOSIT_METHOD, DEPOSIT_NOTE } from "../../domain/order-deposit";
import { orderNumberOf } from "../../domain/order-search";
import type { AuthContext } from "../../ports/token-verifier";
import type { OrderPatch, OrderRepository } from "../../ports/order-repository";
import { escapeLike } from "./escape-like";
import { orderEvents } from "./order-events-schema";
import { orderPayments } from "./order-payments-schema";
import { clients, orders, profiles } from "./schema";
import type { Tx, WithUser } from "./with-user";

/** Order columns plus the client name from the join and the time of the last move to delivered (while delivered). */
const orderColumns = {
  ...getTableColumns(orders),
  clientName: clients.name,
  deliveredAt: sql<Date | string | null>`case when ${orders.stage} = 'delivered' then (
    select max(e.at) from public.order_events e
    where e.order_id = ${orders.id} and e.kind = 'stage' and e.to_stage = 'delivered'
  ) end`,
  // The live link of the order (one at most, by the partial unique index): a subselect, not one call per card.
  approvalStatus: sql<Order["approvalStatus"]>`(
    select a.status from public.order_approvals a
    where a.order_id = ${orders.id} and a.status <> 'superseded' limit 1
  )`,
};

/** An order row as selected by {@link orderColumns}. */
type OrderDbRow = typeof orders.$inferSelect & {
  readonly clientName: string;
  readonly deliveredAt: Date | string | null;
  readonly approvalStatus: Order["approvalStatus"];
};

/**
 * Maps a row to the API shape.
 *
 * @param row - Database row with the client name.
 * @returns The order with ISO timestamps.
 */
function toOrder(row: OrderDbRow): Order {
  return {
    id: row.id,
    clientId: row.clientId,
    clientName: row.clientName,
    number: row.number,
    title: row.title,
    garmentType: row.garmentType,
    fabricNote: row.fabricNote,
    fabricItemId: row.fabricItemId,
    liningNote: row.liningNote,
    liningItemId: row.liningItemId,
    nextAppointment:
      row.nextAppointmentAt && row.nextAppointmentKind
        ? { at: row.nextAppointmentAt.toISOString(), kind: row.nextAppointmentKind }
        : null,
    designId: row.designId,
    patternVersionId: row.patternVersionId,
    measurementSetId: row.measurementSetId,
    deliveredAt: row.deliveredAt === null ? null : new Date(row.deliveredAt).toISOString(),
    stage: row.stage,
    approvalStatus: row.approvalStatus ?? null,
    pricePiastres: row.pricePiastres,
    paidPiastres: row.paidPiastres,
    dueDate: row.dueDate,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Turns the appointment object into its two columns (null clears both).
 *
 * @param appointment - The appointment, or null.
 * @returns Column values.
 */
function appointmentColumns(
  appointment: OrderAppointment | null,
): Pick<typeof orders.$inferInsert, "nextAppointmentAt" | "nextAppointmentKind"> {
  return {
    nextAppointmentAt: appointment ? new Date(appointment.at) : null,
    nextAppointmentKind: appointment?.kind ?? null,
  };
}

/**
 * Turns a create request into the columns of a new row (omitted optional fields take the column default, null).
 *
 * @param ownerId - The caller.
 * @param input - Validated fields.
 * @returns Column values for `values`.
 */
function toInsertValues(ownerId: string, input: CreateOrderInput): typeof orders.$inferInsert {
  // The deposit is not an order column: it becomes the first payment (see `create`).
  const { nextAppointment, ...rest } = input;
  return { ...rest, paidPiastres: 0, ownerId, ...appointmentColumns(nextAppointment ?? null) };
}

/**
 * Records a deposit taken while creating an order as its first payment; the trigger sets the order's paid amount.
 *
 * @param tx - The user's transaction.
 * @param ownerId - The caller.
 * @param orderId - The new order.
 * @param amount - The deposit in piastres.
 */
async function insertDeposit(tx: Tx, ownerId: string, orderId: string, amount: number): Promise<void> {
  const [profile] = await tx.select({ name: profiles.name }).from(profiles).where(eq(profiles.id, ownerId));
  await tx.insert(orderPayments).values({
    orderId,
    ownerId,
    amountPiastres: amount,
    method: DEPOSIT_METHOD,
    receivedBy: profile?.name || DEFAULT_RECEIVER,
    note: DEPOSIT_NOTE,
    paidOn: sql`(now() at time zone 'Africa/Cairo')::date`,
  });
}

/**
 * Turns an update request into table columns: the appointment object becomes two columns, an omitted field stays.
 *
 * @param patch - Fields to change.
 * @returns Column values for `set`.
 */
function toColumns(patch: OrderPatch): Partial<typeof orders.$inferInsert> {
  const { nextAppointment, ...rest } = patch;
  return nextAppointment === undefined ? rest : { ...rest, ...appointmentColumns(nextAppointment) };
}

/**
 * Builds the WHERE conditions of the list filters.
 *
 * @param query - The list query.
 * @returns The combined condition, or undefined for no filter.
 */
function listFilter(query: ListOrdersQuery): SQL | undefined {
  const { stage, clientId, q, appointmentOn } = query;
  const filters: (SQL | undefined)[] = [];
  if (stage) filters.push(eq(orders.stage, stage));
  if (clientId) filters.push(eq(orders.clientId, clientId));
  if (q) {
    const number = orderNumberOf(q);
    const pattern = `%${escapeLike(q)}%`;
    filters.push(
      or(
        ilike(orders.title, pattern),
        ilike(clients.name, pattern),
        number === undefined ? undefined : eq(orders.number, number),
      ),
    );
  }
  if (appointmentOn) {
    // The Cairo calendar day of the appointment, computed in the database so daylight saving is right.
    filters.push(
      sql`(${orders.nextAppointmentAt} at time zone 'Africa/Cairo')::date = ${appointmentOn}::date`,
    );
  }
  const present = filters.filter((filter): filter is SQL => filter !== undefined);
  return present.length > 0 ? and(...present) : undefined;
}

/**
 * Reads one order with its client name.
 *
 * @param tx - The user's transaction.
 * @param id - Order id.
 * @returns The order, or undefined.
 */
async function readOne(tx: Tx, id: string): Promise<Order | undefined> {
  const [row] = await tx
    .select(orderColumns)
    .from(orders)
    .innerJoin(clients, and(eq(clients.id, orders.clientId), eq(clients.ownerId, orders.ownerId)))
    .where(eq(orders.id, id));
  return row ? toOrder(row) : undefined;
}

/**
 * Reads one page of orders and the total of the filter.
 *
 * @param tx - The user's transaction.
 * @param query - Filters and paging.
 * @returns The page.
 */
async function readPage(tx: Tx, query: ListOrdersQuery): Promise<Page<Order>> {
  const { limit, offset, appointmentOn } = query;
  const where = listFilter(query);
  const withClient = and(eq(clients.id, orders.clientId), eq(clients.ownerId, orders.ownerId));
  const order = appointmentOn
    ? [asc(orders.nextAppointmentAt), asc(orders.id)]
    : [desc(orders.createdAt), desc(orders.id)];
  const rows = await tx
    .select(orderColumns)
    .from(orders)
    .innerJoin(clients, withClient)
    .where(where)
    .orderBy(...order)
    .limit(limit)
    .offset(offset);
  const [counted] = await tx
    .select({ total: sql<number>`count(*)::int` })
    .from(orders)
    .innerJoin(clients, withClient)
    .where(where);
  return { items: rows.map(toOrder), total: counted?.total ?? 0, limit, offset };
}

/**
 * Reads the history of one order, oldest first.
 *
 * @param tx - The user's transaction.
 * @param orderId - Order id.
 * @returns The events.
 */
async function readEvents(tx: Tx, orderId: string): Promise<OrderEvent[]> {
  const rows = await tx
    .select()
    .from(orderEvents)
    .where(eq(orderEvents.orderId, orderId))
    .orderBy(asc(orderEvents.at), asc(orderEvents.id));
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    fromStage: row.fromStage,
    toStage: row.toStage,
    actorId: row.actorId,
    data: row.data,
    at: row.at.toISOString(),
  }));
}

/**
 * Appends a `message` event: the template name goes in `data`, the text is never stored.
 *
 * @param tx - The user's transaction.
 * @param ctx - Verified caller (the stamp of the event).
 * @param orderId - Order id (the caller has read it).
 * @param kind - The message template.
 * @returns The new event.
 */
async function insertMessageEvent(
  tx: Tx,
  ctx: AuthContext,
  orderId: string,
  kind: OrderMessageInput["kind"],
): Promise<OrderEvent> {
  const [order] = await tx.select({ ownerId: orders.ownerId }).from(orders).where(eq(orders.id, orderId));
  if (!order) throw new Error("order not readable");
  const [row] = await tx
    .insert(orderEvents)
    .values({
      orderId,
      ownerId: order.ownerId,
      kind: "message",
      actorId: ctx.userId,
      data: { template: kind },
    })
    .returning();
  if (!row) throw new Error("insert returned no row");
  return { ...row, at: row.at.toISOString() };
}

/**
 * Creates the Drizzle order repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns An OrderRepository.
 */
export function createOrderRepository(withUser: WithUser): OrderRepository {
  return {
    create: (ctx, input) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx
          .insert(orders)
          .values(toInsertValues(ctx.userId, input))
          .returning({ id: orders.id });
        if (!row) throw new Error("insert returned no row");
        if (input.paidPiastres > 0) await insertDeposit(tx, ctx.userId, row.id, input.paidPiastres);
        const order = await readOne(tx, row.id);
        if (!order) throw new Error("inserted order not readable");
        return order;
      }),
    list: (ctx, query) => withUser(ctx, (tx) => readPage(tx, query)),
    get: (ctx, id) => withUser(ctx, (tx) => readOne(tx, id)),
    update: (ctx, id, patch) =>
      withUser(ctx, async (tx) => {
        const updated = await tx
          .update(orders)
          .set({ ...toColumns(patch), updatedAt: new Date() })
          .where(eq(orders.id, id))
          .returning({ id: orders.id });
        return updated.length === 0 ? undefined : readOne(tx, id);
      }),
    remove: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const deleted = await tx.delete(orders).where(eq(orders.id, id)).returning({ id: orders.id });
        return deleted.length > 0;
      }),
    listEvents: (ctx, orderId) => withUser(ctx, (tx) => readEvents(tx, orderId)),
    recordMessage: (ctx, orderId, kind) => withUser(ctx, (tx) => insertMessageEvent(tx, ctx, orderId, kind)),
    canEdit: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const rows = await tx.select({ id: orders.id }).from(orders).where(eq(orders.id, id)).for("update");
        return rows.length > 0;
      }),
    getPhotoPaths: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx
          .select({ photoPaths: orders.photoPaths })
          .from(orders)
          .where(eq(orders.id, id));
        return row?.photoPaths;
      }),
    setPhotoPaths: (ctx, id, paths) =>
      withUser(ctx, async (tx) => {
        const updated = await tx
          .update(orders)
          .set({ photoPaths: [...paths] })
          .where(eq(orders.id, id))
          .returning({ id: orders.id });
        return updated.length > 0;
      }),
  };
}
