/** Drizzle report log: every query runs as the user through withUser, so RLS (`reports` and `money` permissions) decides what is visible. */
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { cairoDay } from "../../domain/cairo-day";
import type { ClientLedger } from "../../domain/reports";
import type { ReportRepository, StoredReport } from "../../ports/report-repository";
import { orderPayments } from "./order-payments-schema";
import { workshopReportCounters, workshopReports } from "./reports-schema";
import { clients, orders } from "./schema";
import type { Tx, WithUser } from "./with-user";
import { workshopCan } from "./workshop-can";

/**
 * Maps a row to the stored report shape.
 *
 * @param row - Database row.
 * @returns The report with an ISO time.
 */
function toStored(row: typeof workshopReports.$inferSelect): StoredReport {
  return {
    id: row.id,
    year: row.year,
    seq: row.seq,
    kind: row.kind,
    clientId: row.clientId,
    from: row.fromDay,
    to: row.toDay,
    include: row.include,
    sentVia: row.sentVia,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Takes the next sequence number of a workshop and year with one atomic upsert, so parallel requests get different numbers.
 *
 * @param tx - The user's transaction.
 * @param ownerId - Workshop owner.
 * @param year - Cairo year of the issue day.
 * @returns The number, from 1.
 */
async function nextSeq(tx: Tx, ownerId: string, year: number): Promise<number> {
  const [row] = await tx
    .insert(workshopReportCounters)
    .values({ ownerId, year, lastNo: 1 })
    .onConflictDoUpdate({
      target: [workshopReportCounters.ownerId, workshopReportCounters.year],
      set: { lastNo: sql`${workshopReportCounters.lastNo} + 1` },
    })
    .returning({ lastNo: workshopReportCounters.lastNo });
  if (!row) throw new Error("report counter returned no row");
  return row.lastNo;
}

/**
 * A client's orders and the live payments on them.
 *
 * @param tx - The user's transaction.
 * @param clientId - Client id.
 * @returns The ledger the statement reads.
 */
async function ledgerOf(tx: Tx, clientId: string): Promise<ClientLedger> {
  const orderRows = await tx
    .select({
      id: orders.id,
      number: orders.number,
      title: orders.title,
      stage: orders.stage,
      createdAt: orders.createdAt,
      pricePiastres: orders.pricePiastres,
    })
    .from(orders)
    .where(eq(orders.clientId, clientId));
  const payments = await tx
    .select({
      id: orderPayments.id,
      orderId: orderPayments.orderId,
      paidOn: orderPayments.paidOn,
      method: orderPayments.method,
      amountPiastres: orderPayments.amountPiastres,
      note: orderPayments.note,
    })
    .from(orderPayments)
    .innerJoin(orders, eq(orders.id, orderPayments.orderId))
    .where(and(eq(orders.clientId, clientId), isNull(orderPayments.voidedAt)));
  return {
    orders: orderRows.map(({ createdAt, ...order }) => ({ ...order, createdOn: cairoDay(createdAt) })),
    payments,
  };
}

/**
 * One page of logged reports, newest first, with the client's name.
 *
 * @param tx - The user's transaction.
 * @param page - Paging.
 * @param page.limit - Page size.
 * @param page.offset - Rows to skip.
 * @returns The rows and the total.
 */
async function pageOfReports(tx: Tx, { limit, offset }: { limit: number; offset: number }) {
  const rows = await tx
    .select({ report: workshopReports, clientName: clients.name })
    .from(workshopReports)
    .leftJoin(
      clients,
      and(eq(clients.id, workshopReports.clientId), eq(clients.ownerId, workshopReports.ownerId)),
    )
    .orderBy(desc(workshopReports.createdAt), desc(workshopReports.id))
    .limit(limit)
    .offset(offset);
  const [counted] = await tx.select({ total: sql<number>`count(*)::int` }).from(workshopReports);
  return {
    rows: rows.map(({ report, clientName }) => ({ ...toStored(report), clientName })),
    total: counted?.total ?? 0,
  };
}

/**
 * Creates the Drizzle report repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns A ReportRepository.
 */
export function createReportRepository(withUser: WithUser): ReportRepository {
  return {
    can: (ctx, permission) => workshopCan(withUser, ctx, permission),
    clientLedger: (ctx, clientId) => withUser(ctx, (tx) => ledgerOf(tx, clientId)),
    issue: (ctx, input) =>
      withUser(ctx, async (tx) => {
        const seq = await nextSeq(tx, ctx.userId, input.year);
        const [row] = await tx
          .insert(workshopReports)
          .values({
            ownerId: ctx.userId,
            year: input.year,
            seq,
            kind: input.kind,
            clientId: input.clientId,
            fromDay: input.from,
            toDay: input.to,
            include: input.include,
            sentVia: input.sentVia,
            createdBy: ctx.userId,
          })
          .returning();
        if (!row) throw new Error("report insert returned no row");
        return toStored(row);
      }),
    list: (ctx, page) => withUser(ctx, (tx) => pageOfReports(tx, page)),
    get: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx.select().from(workshopReports).where(eq(workshopReports.id, id));
        return row ? toStored(row) : undefined;
      }),
  };
}
