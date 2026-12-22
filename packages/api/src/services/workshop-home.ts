/** Use case of the workshop home (FR-WS-10): composes the payment reports (one source of the money rules, ADR-438) with the order and client counts. */
import { HOME_LATE_ROWS, ORDER_STAGES, type WorkshopHome } from "@tafsila/schemas";
import { cairoDay } from "../domain/cairo-day";
import { monthStart } from "../domain/payment-reports";
import { changePercent, weekStart } from "../domain/workshop-home";
import type { WorkshopHomeRepository } from "../ports/workshop-home-repository";
import type { AuthContext } from "../ports/token-verifier";
import { outstandingByClient, paymentSummary, type OrderPaymentReportDeps } from "./order-payment-reports";

/** Ports the home needs on top of the payment reports. */
export interface WorkshopHomeDeps extends OrderPaymentReportDeps {
  readonly workshopHome: WorkshopHomeRepository;
}

/** Index of this month in the monthly series (the last one) and of the month before it. */
const LAST_MONTH_BACK = 2;

/** The money parts of the home. */
type MoneyParts = Pick<WorkshopHome, "collected" | "owed" | "monthly" | "lateTop">;

/** What a caller without the `money` permission gets instead of the money parts. */
const NO_MONEY: MoneyParts = { collected: null, owed: null, monthly: null, lateTop: null };

/**
 * The money parts, taken from the payment reports (one source of the money rules, ADR-438).
 *
 * @param deps - Report repository and clock.
 * @param ctx - Verified caller.
 * @returns Collected, owed, the six months and the late rows.
 */
async function moneyParts(deps: OrderPaymentReportDeps, ctx: AuthContext): Promise<MoneyParts> {
  const [summary, outstanding] = await Promise.all([
    paymentSummary(deps, ctx, {}),
    outstandingByClient(deps, ctx),
  ]);
  const thisMonth = summary.monthly.at(-1)?.collectedPiastres ?? 0;
  const lastMonth = summary.monthly.at(-LAST_MONTH_BACK)?.collectedPiastres ?? 0;
  const lateTop = outstanding.items.flatMap((item) =>
    item.oldestLateOrder
      ? [
          {
            clientName: item.client.name,
            orderId: item.oldestLateOrder.id,
            orderNumber: item.oldestLateOrder.number,
            orderTitle: item.oldestLateOrder.title,
            remainingPiastres: item.oldestLateOrder.remainingPiastres,
            daysLate: item.daysLate,
          },
        ]
      : [],
  );
  return {
    collected: {
      thisMonthPiastres: thisMonth,
      lastMonthPiastres: lastMonth,
      changePercent: changePercent(thisMonth, lastMonth),
    },
    owed: {
      piastres: summary.outstandingPiastres,
      lateCount: summary.late.orders,
      latePiastres: summary.late.amountPiastres,
    },
    monthly: summary.monthly,
    lateTop: lateTop.slice(0, HOME_LATE_ROWS),
  };
}

/**
 * Builds everything the home shows; "today", the month and the week are Cairo days from the clock. A caller without the `money` permission gets the counts and appointments but null money parts (ADR-448).
 *
 * @param deps - Report repository, home repository and clock.
 * @param ctx - Verified caller.
 * @returns The home body.
 */
export async function workshopHome(deps: WorkshopHomeDeps, ctx: AuthContext): Promise<WorkshopHome> {
  const today = cairoDay(deps.clock.now());
  const [counts, appointmentsToday, money] = await Promise.all([
    deps.workshopHome.counts(ctx, { weekStart: weekStart(today), monthStart: monthStart(today, 0) }),
    deps.workshopHome.appointmentsOn(ctx, today),
    deps.workshopHome.canSeeMoney(ctx).then((allowed) => (allowed ? moneyParts(deps, ctx) : null)),
  ]);
  const byStage = ORDER_STAGES.filter((stage) => stage !== "delivered").map((stage) => ({
    stage,
    count: counts.byStage[stage],
  }));
  return {
    ...(money ?? NO_MONEY),
    orders: {
      open: byStage.reduce((sum, row) => sum + row.count, 0),
      deliveredThisWeek: counts.deliveredThisWeek,
      byStage,
    },
    clients: { newThisMonth: counts.newClients, total: counts.totalClients },
    appointmentsToday,
  };
}
