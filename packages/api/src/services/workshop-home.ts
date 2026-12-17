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

/**
 * Builds everything the home shows; "today", the month and the week are Cairo days from the clock.
 *
 * @param deps - Report repository, home repository and clock.
 * @param ctx - Verified caller.
 * @returns The home body.
 */
export async function workshopHome(deps: WorkshopHomeDeps, ctx: AuthContext): Promise<WorkshopHome> {
  const today = cairoDay(deps.clock.now());
  const [summary, outstanding, counts, appointmentsToday] = await Promise.all([
    paymentSummary(deps, ctx, {}),
    outstandingByClient(deps, ctx),
    deps.workshopHome.counts(ctx, { weekStart: weekStart(today), monthStart: monthStart(today, 0) }),
    deps.workshopHome.appointmentsOn(ctx, today),
  ]);
  const thisMonth = summary.monthly.at(-1)?.collectedPiastres ?? 0;
  const lastMonth = summary.monthly.at(-LAST_MONTH_BACK)?.collectedPiastres ?? 0;
  const byStage = ORDER_STAGES.filter((stage) => stage !== "delivered").map((stage) => ({
    stage,
    count: counts.byStage[stage],
  }));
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
    orders: {
      open: byStage.reduce((sum, row) => sum + row.count, 0),
      deliveredThisWeek: counts.deliveredThisWeek,
      byStage,
    },
    clients: { newThisMonth: counts.newClients, total: counts.totalClients },
    appointmentsToday,
    monthly: summary.monthly,
    lateTop: lateTop.slice(0, HOME_LATE_ROWS),
  };
}
