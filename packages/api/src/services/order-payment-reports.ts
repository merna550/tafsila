/** Use cases of the payment reports (FR-WS-09, FR-WS-10): the payments page, the period summary and the balances per client. */
import {
  REPORT_MONTHS,
  type OrderPaymentMethod,
  type OutstandingResponse,
  type PaymentListQuery,
  type PaymentSummary,
  type PaymentSummaryQuery,
} from "@tafsila/schemas";
import { cairoDay } from "../domain/cairo-day";
import {
  daysLate,
  isLatePayment,
  lastMonths,
  methodSplit,
  monthStart,
  paymentStatus,
} from "../domain/payment-reports";
import type { Clock } from "../ports/clock";
import type {
  CollectedRow,
  OpenOrderRow,
  OrderPaymentReportRepository,
} from "../ports/order-payment-report-repository";
import type { AuthContext } from "../ports/token-verifier";

/** Ports the report use cases need; "today" always comes from the clock, in Cairo. */
export interface OrderPaymentReportDeps {
  readonly orderPaymentReports: OrderPaymentReportRepository;
  readonly clock: Clock;
}

/** One page of payments, with the type the route returns. */
type PaymentPage = {
  items: ReturnType<typeof toItem>[];
  total: number;
  limit: number;
  offset: number;
};

/**
 * Shapes a stored row as a payments page line.
 *
 * @param row - A repository row.
 * @returns The line with its derived status.
 */
function toItem(row: Awaited<ReturnType<OrderPaymentReportRepository["listPayments"]>>["rows"][number]) {
  return {
    id: row.id,
    orderId: row.orderId,
    orderNumber: row.orderNumber,
    orderTitle: row.orderTitle,
    client: { id: row.clientId, name: row.clientName },
    amountPiastres: row.amountPiastres,
    method: row.method,
    paidOn: row.paidOn,
    receivedBy: row.receivedBy,
    note: row.note,
    status: paymentStatus(row.priorPaidPiastres, row.amountPiastres, row.orderPricePiastres),
    createdAt: row.createdAt,
  };
}

/**
 * Lists live payments newest first with client, order and status.
 *
 * @param deps - Report repository.
 * @param ctx - Verified caller.
 * @param query - Period, method, text and paging.
 * @returns One page.
 */
export async function listPaymentReport(
  deps: Pick<OrderPaymentReportDeps, "orderPaymentReports">,
  ctx: AuthContext,
  query: PaymentListQuery,
): Promise<PaymentPage> {
  const { rows, total } = await deps.orderPaymentReports.listPayments(ctx, query);
  return { items: rows.map(toItem), total, limit: query.limit, offset: query.offset };
}

/**
 * Sums collected rows paid within a period.
 *
 * @param rows - Per-day, per-method sums.
 * @param from - First day.
 * @param to - Last day.
 * @returns The amount, the count and the amount per method.
 */
function collectedIn(rows: readonly CollectedRow[], from: string, to: string) {
  const perMethod: Partial<Record<OrderPaymentMethod, number>> = {};
  let amount = 0;
  let count = 0;
  for (const row of rows) {
    if (row.paidOn < from || row.paidOn > to) continue;
    amount += row.amountPiastres;
    count += row.count;
    perMethod[row.method] = (perMethod[row.method] ?? 0) + row.amountPiastres;
  }
  return { amount, count, perMethod };
}

/**
 * Collected money per month for the last months, today's month last; months without payments are 0.
 *
 * @param rows - Per-day, per-method sums.
 * @param today - Today in Cairo.
 * @returns Always `REPORT_MONTHS` entries, oldest first.
 */
function monthlySeries(rows: readonly CollectedRow[], today: string) {
  return lastMonths(today, REPORT_MONTHS).map((month) => ({
    month,
    collectedPiastres: rows
      .filter((row) => row.paidOn.startsWith(month))
      .reduce((sum, row) => sum + row.amountPiastres, 0),
  }));
}

/**
 * Counts the distinct clients of some orders.
 *
 * @param orders - Orders.
 * @returns How many clients own them.
 */
const clientCount = (orders: readonly OpenOrderRow[]): number => new Set(orders.map((o) => o.clientId)).size;

/**
 * The summary of a period: collected, owed, late, method split and the last six months.
 *
 * @param deps - Report repository and clock.
 * @param ctx - Verified caller.
 * @param query - Period; this month so far by default (Cairo days).
 * @returns The summary.
 */
export async function paymentSummary(
  deps: OrderPaymentReportDeps,
  ctx: AuthContext,
  query: PaymentSummaryQuery,
): Promise<PaymentSummary> {
  const today = cairoDay(deps.clock.now());
  const from = query.from ?? monthStart(today, 0);
  const to = query.to ?? today;
  const seriesStart = monthStart(today, REPORT_MONTHS - 1);
  const [rows, open] = await Promise.all([
    deps.orderPaymentReports.collected(ctx, from < seriesStart ? from : seriesStart, to > today ? to : today),
    deps.orderPaymentReports.openOrders(ctx),
  ]);
  const period = collectedIn(rows, from, to);
  const late = open.filter((order) => isLatePayment(order, today));
  return {
    from,
    to,
    collectedPiastres: period.amount,
    paymentCount: period.count,
    outstandingPiastres: open.reduce((sum, order) => sum + order.remainingPiastres, 0),
    outstandingClients: clientCount(open),
    late: {
      amountPiastres: late.reduce((sum, order) => sum + order.remainingPiastres, 0),
      clients: clientCount(late),
      orders: late.length,
    },
    methodSplitPercent: methodSplit(period.perMethod),
    monthly: monthlySeries(rows, today),
  };
}

/**
 * Orders the late orders of a client: the earliest due date first, no date last, then by number.
 *
 * @param a - One late order.
 * @param b - Another.
 * @returns Sort order.
 */
function byOldest(a: OpenOrderRow, b: OpenOrderRow): number {
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  return a.number - b.number;
}

/**
 * What every client still owes, the biggest balance first, with the oldest late order and its days late.
 *
 * @param deps - Report repository and clock.
 * @param ctx - Verified caller.
 * @returns The balances and their total.
 */
export async function outstandingByClient(
  deps: OrderPaymentReportDeps,
  ctx: AuthContext,
): Promise<OutstandingResponse> {
  const today = cairoDay(deps.clock.now());
  const open = await deps.orderPaymentReports.openOrders(ctx);
  const perClient = new Map<string, OpenOrderRow[]>();
  for (const order of open) perClient.set(order.clientId, [...(perClient.get(order.clientId) ?? []), order]);
  const items = [...perClient.values()].map((orders) => {
    const oldest = orders.filter((order) => isLatePayment(order, today)).sort(byOldest)[0];
    return {
      client: { id: orders[0]!.clientId, name: orders[0]!.clientName },
      remainingPiastres: orders.reduce((sum, order) => sum + order.remainingPiastres, 0),
      openOrders: orders.length,
      oldestLateOrder: oldest
        ? {
            id: oldest.id,
            number: oldest.number,
            title: oldest.title,
            dueDate: oldest.dueDate,
            remainingPiastres: oldest.remainingPiastres,
          }
        : null,
      daysLate: oldest ? daysLate(oldest.dueDate, today) : 0,
    };
  });
  items.sort(
    (a, b) => b.remainingPiastres - a.remainingPiastres || a.client.name.localeCompare(b.client.name),
  );
  return { items, totalPiastres: items.reduce((sum, item) => sum + item.remainingPiastres, 0) };
}
