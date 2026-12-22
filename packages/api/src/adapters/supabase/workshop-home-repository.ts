/** Drizzle workshop home: read-only queries run as the user through withUser, so RLS decides what is visible. */
import { ORDER_STAGES, type OrderStage } from "@tafsila/schemas";
import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import type { WorkshopHomeRepository } from "../../ports/workshop-home-repository";
import { clients, orders } from "./schema";
import { workshopCan } from "./workshop-can";
import type { Tx, WithUser } from "./with-user";

/**
 * The Cairo calendar day of a timestamp column, so daylight saving is right.
 *
 * @param column - A timestamp column.
 * @returns The SQL expression of the day.
 */
function cairoDate(column: unknown) {
  return sql`(${column} at time zone 'Africa/Cairo')::date`;
}

/**
 * Counts orders per stage.
 *
 * @param tx - The user's transaction.
 * @returns Every stage with its count (0 when none).
 */
async function stageCounts(tx: Tx): Promise<Record<OrderStage, number>> {
  const rows = await tx
    .select({ stage: orders.stage, total: sql<number>`count(*)::int` })
    .from(orders)
    .groupBy(orders.stage);
  const counts = Object.fromEntries(ORDER_STAGES.map((stage) => [stage, 0])) as Record<OrderStage, number>;
  for (const row of rows) counts[row.stage] = row.total;
  return counts;
}

/**
 * Counts delivered orders whose last move to delivered is on or after a Cairo day.
 *
 * @param tx - The user's transaction.
 * @param from - First day of the period.
 * @returns The count.
 */
async function deliveredSince(tx: Tx, from: string): Promise<number> {
  const [row] = await tx
    .select({ total: sql<number>`count(*)::int` })
    .from(orders)
    .where(
      and(
        eq(orders.stage, "delivered"),
        sql`(select max((e.at at time zone 'Africa/Cairo')::date) from public.order_events e
          where e.order_id = ${orders.id} and e.kind = 'stage' and e.to_stage = 'delivered') >= ${from}::date`,
      ),
    );
  return row?.total ?? 0;
}

/**
 * Counts all clients and those created on or after a Cairo day.
 *
 * @param tx - The user's transaction.
 * @param from - First day of the period.
 * @returns The two counts.
 */
async function clientCounts(tx: Tx, from: string): Promise<{ total: number; recent: number }> {
  const [row] = await tx
    .select({
      total: sql<number>`count(*)::int`,
      recent: sql<number>`count(*) filter (where ${cairoDate(clients.createdAt)} >= ${from}::date)::int`,
    })
    .from(clients);
  return { total: row?.total ?? 0, recent: row?.recent ?? 0 };
}

/**
 * Creates the Drizzle workshop home repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns A WorkshopHomeRepository.
 */
export function createWorkshopHomeRepository(withUser: WithUser): WorkshopHomeRepository {
  return {
    canSeeMoney: (ctx) => workshopCan(withUser, ctx, "money"),
    counts: (ctx, periods) =>
      withUser(ctx, async (tx) => {
        const byStage = await stageCounts(tx);
        const deliveredThisWeek = await deliveredSince(tx, periods.weekStart);
        const people = await clientCounts(tx, periods.monthStart);
        return {
          byStage,
          deliveredThisWeek,
          newClients: people.recent,
          totalClients: people.total,
        };
      }),
    appointmentsOn: (ctx, day) =>
      withUser(ctx, async (tx) => {
        const rows = await tx
          .select({
            orderId: orders.id,
            orderNumber: orders.number,
            orderTitle: orders.title,
            clientName: clients.name,
            stage: orders.stage,
            kind: orders.nextAppointmentKind,
            at: orders.nextAppointmentAt,
          })
          .from(orders)
          .innerJoin(clients, and(eq(clients.id, orders.clientId), eq(clients.ownerId, orders.ownerId)))
          .where(
            and(
              isNotNull(orders.nextAppointmentAt),
              isNotNull(orders.nextAppointmentKind),
              sql`${cairoDate(orders.nextAppointmentAt)} = ${day}::date`,
            ),
          )
          .orderBy(asc(orders.nextAppointmentAt), asc(orders.id));
        return rows.flatMap((row) =>
          row.at && row.kind ? [{ ...row, kind: row.kind, at: row.at.toISOString() }] : [],
        );
      }),
  };
}
