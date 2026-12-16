/** Drizzle payment reports: read-only queries run as the user through withUser, so RLS (`money` permission) decides what is visible. */
import type { PaymentListQuery } from "@tafsila/schemas";
import { and, desc, eq, gt, gte, ilike, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { orderNumberOf } from "../../domain/order-search";
import type { OrderPaymentReportRepository } from "../../ports/order-payment-report-repository";
import { escapeLike } from "./escape-like";
import { orderPayments } from "./order-payments-schema";
import { clients, orders } from "./schema";
import type { Tx, WithUser } from "./with-user";

/**
 * The live payments with, for each, what the same order had paid before it (window over the order's live payments).
 *
 * @param tx - The user's transaction.
 * @returns A subquery named `ledger`.
 */
function ledgerOf(tx: Tx) {
  const prior = sql<number>`coalesce(sum(${orderPayments.amountPiastres}) over (partition by ${orderPayments.orderId} order by ${orderPayments.createdAt}, ${orderPayments.id} rows between unbounded preceding and 1 preceding), 0)::float8`;
  return tx
    .select({
      id: orderPayments.id,
      orderId: orderPayments.orderId,
      amountPiastres: orderPayments.amountPiastres,
      method: orderPayments.method,
      paidOn: orderPayments.paidOn,
      receivedBy: orderPayments.receivedBy,
      note: orderPayments.note,
      createdAt: orderPayments.createdAt,
      prior: prior.as("prior_paid"),
    })
    .from(orderPayments)
    .where(isNull(orderPayments.voidedAt))
    .as("ledger");
}

/**
 * Builds the WHERE conditions of the list filters.
 *
 * @param ledger - The ledger subquery.
 * @param query - The list query.
 * @returns The combined condition, or undefined for no filter.
 */
function listFilter(ledger: ReturnType<typeof ledgerOf>, query: PaymentListQuery): SQL | undefined {
  const { from, to, method, q } = query;
  const filters: (SQL | undefined)[] = [];
  if (from) filters.push(gte(ledger.paidOn, from));
  if (to) filters.push(lte(ledger.paidOn, to));
  if (method) filters.push(eq(ledger.method, method));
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
  const present = filters.filter((filter): filter is SQL => filter !== undefined);
  return present.length > 0 ? and(...present) : undefined;
}

/**
 * One page of live payments with their order and client, plus how many match.
 *
 * @param tx - The user's transaction.
 * @param query - Period, method, text and paging.
 * @returns The page rows and the total.
 */
async function pageOfPayments(tx: Tx, query: PaymentListQuery) {
  const ledger = ledgerOf(tx);
  const rows = await tx
    .select({
      id: ledger.id,
      orderId: ledger.orderId,
      orderNumber: orders.number,
      orderTitle: orders.title,
      clientId: clients.id,
      clientName: clients.name,
      amountPiastres: ledger.amountPiastres,
      method: ledger.method,
      paidOn: ledger.paidOn,
      receivedBy: ledger.receivedBy,
      note: ledger.note,
      createdAt: ledger.createdAt,
      orderPricePiastres: orders.pricePiastres,
      priorPaidPiastres: ledger.prior,
    })
    .from(ledger)
    .innerJoin(orders, eq(orders.id, ledger.orderId))
    .innerJoin(clients, and(eq(clients.id, orders.clientId), eq(clients.ownerId, orders.ownerId)))
    .where(listFilter(ledger, query))
    .orderBy(desc(ledger.paidOn), desc(ledger.createdAt), desc(ledger.id))
    .limit(query.limit)
    .offset(query.offset);
  const [counted] = await tx
    .select({ total: sql<number>`count(*)::int` })
    .from(ledger)
    .innerJoin(orders, eq(orders.id, ledger.orderId))
    .innerJoin(clients, and(eq(clients.id, orders.clientId), eq(clients.ownerId, orders.ownerId)))
    .where(listFilter(ledger, query));
  return {
    rows: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
    total: counted?.total ?? 0,
  };
}

/**
 * Live payments between two days summed per day and method.
 *
 * @param tx - The user's transaction.
 * @param from - First day.
 * @param to - Last day.
 * @returns The sums.
 */
function collectedRows(tx: Tx, from: string, to: string) {
  return tx
    .select({
      paidOn: orderPayments.paidOn,
      method: orderPayments.method,
      amountPiastres: sql<number>`sum(${orderPayments.amountPiastres})::float8`,
      count: sql<number>`count(*)::int`,
    })
    .from(orderPayments)
    .where(
      and(isNull(orderPayments.voidedAt), gte(orderPayments.paidOn, from), lte(orderPayments.paidOn, to)),
    )
    .groupBy(orderPayments.paidOn, orderPayments.method);
}

/**
 * Orders whose price is above what was paid, with their client.
 *
 * @param tx - The user's transaction.
 * @returns The open orders.
 */
function openOrderRows(tx: Tx) {
  return tx
    .select({
      id: orders.id,
      number: orders.number,
      title: orders.title,
      clientId: clients.id,
      clientName: clients.name,
      stage: orders.stage,
      dueDate: orders.dueDate,
      remainingPiastres: sql<number>`(${orders.pricePiastres} - ${orders.paidPiastres})`,
    })
    .from(orders)
    .innerJoin(clients, and(eq(clients.id, orders.clientId), eq(clients.ownerId, orders.ownerId)))
    .where(gt(orders.pricePiastres, orders.paidPiastres));
}

/**
 * Creates the Drizzle payment report repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns An OrderPaymentReportRepository.
 */
export function createOrderPaymentReportRepository(withUser: WithUser): OrderPaymentReportRepository {
  return {
    listPayments: (ctx, query) => withUser(ctx, (tx) => pageOfPayments(tx, query)),
    collected: (ctx, from, to) => withUser(ctx, (tx) => collectedRows(tx, from, to)),
    openOrders: (ctx) => withUser(ctx, (tx) => openOrderRows(tx)),
  };
}
