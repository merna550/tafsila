/** In-memory payment reports for tests and `pnpm api:test`; they read the same fake ledger and orders as the other memory repositories. */
import { orderNumberOf } from "../../domain/order-search";
import type {
  CollectedRow,
  OpenOrderRow,
  OrderPaymentReportRepository,
  PaymentReportRow,
} from "../../ports/order-payment-report-repository";
import type { MemoryStore, OrderPaymentRow } from "./memory-store";

/**
 * Orders live payments newest first: paid day, then record time, then id.
 *
 * @param a - One payment.
 * @param b - Another.
 * @returns Sort order.
 */
function newestFirst(a: OrderPaymentRow, b: OrderPaymentRow): number {
  return (
    b.paidOn.localeCompare(a.paidOn) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)
  );
}

/**
 * The caller's payments that are not voided, in record order.
 *
 * @param store - Shared fake database.
 * @param ownerId - The caller.
 * @returns The live payments.
 */
function livePayments(store: MemoryStore, ownerId: string): OrderPaymentRow[] {
  return store.orderPayments
    .filter((row) => row.ownerId === ownerId && row.voidedAt === null)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

/**
 * Joins a payment with its order and client.
 *
 * @param store - Shared fake database.
 * @param row - The payment.
 * @param all - Every live payment of the caller in record order (to sum what the order had paid before).
 * @returns The report row, or undefined when the order or client is gone.
 */
function toRow(
  store: MemoryStore,
  row: OrderPaymentRow,
  all: readonly OrderPaymentRow[],
): PaymentReportRow | undefined {
  const order = store.orders.find((o) => o.id === row.orderId);
  const client = order && store.clients.find((c) => c.id === order.clientId);
  if (!order || !client) return undefined;
  const prior = all
    .slice(0, all.indexOf(row))
    .filter((p) => p.orderId === row.orderId)
    .reduce((sum, p) => sum + p.amountPiastres, 0);
  return {
    id: row.id,
    orderId: row.orderId,
    orderNumber: order.number,
    orderTitle: order.title,
    clientId: client.id,
    clientName: client.name,
    amountPiastres: row.amountPiastres,
    method: row.method,
    paidOn: row.paidOn,
    receivedBy: row.receivedBy,
    note: row.note,
    createdAt: row.createdAt,
    orderPricePiastres: order.pricePiastres,
    priorPaidPiastres: prior,
  };
}

/**
 * Whether a report row matches the text search (client name, order title, or the order number for digits).
 *
 * @param row - The report row.
 * @param q - Search text, if any.
 * @returns True when it matches or there is no search.
 */
function matchesText(row: PaymentReportRow, q: string | undefined): boolean {
  if (q === undefined) return true;
  const needle = q.toLowerCase();
  return (
    row.clientName.toLowerCase().includes(needle) ||
    row.orderTitle.toLowerCase().includes(needle) ||
    orderNumberOf(q) === row.orderNumber
  );
}

/**
 * Creates the in-memory payment report repository.
 *
 * @param store - Shared fake database.
 * @returns An OrderPaymentReportRepository.
 */
export function createMemoryOrderPaymentReportRepository(store: MemoryStore): OrderPaymentReportRepository {
  return {
    listPayments(ctx, query) {
      const all = livePayments(store, ctx.userId);
      const rows = all
        .filter((row) => query.from === undefined || row.paidOn >= query.from)
        .filter((row) => query.to === undefined || row.paidOn <= query.to)
        .filter((row) => query.method === undefined || row.method === query.method)
        .sort(newestFirst)
        .map((row) => toRow(store, row, all))
        .filter((row): row is PaymentReportRow => row !== undefined && matchesText(row, query.q));
      return Promise.resolve({
        rows: rows.slice(query.offset, query.offset + query.limit),
        total: rows.length,
      });
    },
    collected(ctx, from, to) {
      const sums = new Map<string, CollectedRow>();
      for (const row of livePayments(store, ctx.userId)) {
        if (row.paidOn < from || row.paidOn > to) continue;
        const key = `${row.paidOn}|${row.method}`;
        const sum = sums.get(key);
        sums.set(key, {
          paidOn: row.paidOn,
          method: row.method,
          amountPiastres: (sum?.amountPiastres ?? 0) + row.amountPiastres,
          count: (sum?.count ?? 0) + 1,
        });
      }
      return Promise.resolve([...sums.values()]);
    },
    openOrders(ctx) {
      const open: OpenOrderRow[] = [];
      for (const order of store.orders) {
        const client = store.clients.find((c) => c.id === order.clientId);
        if (order.ownerId !== ctx.userId || order.pricePiastres <= order.paidPiastres || !client) continue;
        open.push({
          id: order.id,
          number: order.number,
          title: order.title,
          clientId: client.id,
          clientName: client.name,
          stage: order.stage,
          dueDate: order.dueDate,
          remainingPiastres: order.pricePiastres - order.paidPiastres,
        });
      }
      return Promise.resolve(open);
    },
  };
}
