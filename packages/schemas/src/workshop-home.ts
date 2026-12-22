/** Workshop home contract for GET /api/workshop/home (SRS FR-WS-10): the numbers of the morning screen in one response. */
import { z } from "zod";
import { REPORT_MONTHS, monthlyCollectedSchema } from "./order-payment-reports";
import { APPOINTMENT_KINDS, ORDER_STAGES, orderStageSchema } from "./order";

/** Most late payments the home lists. */
export const HOME_LATE_ROWS = 5;

/** An amount in piastres, never negative. */
const piastres = z.number().int().min(0);

/** A count, never negative. */
const count = z.number().int().min(0);

/** One order of today's appointments. */
export const homeAppointmentSchema = z.object({
  orderId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000c2" }),
  orderNumber: z.number().int().meta({ example: 1002 }),
  orderTitle: z.string().meta({ example: "فستان خطوبة" }),
  clientName: z.string().meta({ example: "نورا حسين" }),
  stage: orderStageSchema,
  kind: z.enum(APPOINTMENT_KINDS).meta({ example: "fitting" }),
  at: z.iso.datetime({ offset: true }).meta({ example: "2026-12-17T09:00:00.000Z" }),
});

/** One late payment: the client's oldest late order and what it still owes. */
export const homeLateRowSchema = z.object({
  clientName: z.string().meta({ example: "منة الله فاروق" }),
  orderId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000c2" }),
  orderNumber: z.number().int().meta({ example: 1002 }),
  orderTitle: z.string().meta({ example: "فستان سهرة كحلي" }),
  remainingPiastres: z.number().int().min(1),
  daysLate: z
    .number()
    .int()
    .min(0)
    .meta({ description: "0 for a delivered order with money left and no due date passed" }),
});

/** Response of GET /api/workshop/home. The four money parts (collected, owed, monthly, lateTop) are null when the caller lacks the workshop `money` permission; the counts stay. */
export const workshopHomeSchema = z.object({
  collected: z
    .object({
      thisMonthPiastres: piastres,
      lastMonthPiastres: piastres,
      changePercent: z
        .number()
        .int()
        .nullable()
        .meta({ description: "Whole percent against last month; null when last month collected nothing" }),
    })
    .nullable()
    .meta({ description: "Null without the `money` permission" }),
  owed: z
    .object({ piastres, lateCount: count, latePiastres: piastres })
    .nullable()
    .meta({ description: "Null without the `money` permission" }),
  orders: z.object({
    open: count.meta({ description: "Orders not yet delivered" }),
    deliveredThisWeek: count.meta({ description: "Moved to delivered since Saturday (Cairo)" }),
    byStage: z
      .array(z.object({ stage: orderStageSchema, count }))
      .length(ORDER_STAGES.length - 1)
      .meta({ description: "Open stages only, in work order" }),
  }),
  clients: z.object({ newThisMonth: count, total: count }),
  appointmentsToday: z.array(homeAppointmentSchema).meta({ description: "Soonest first" }),
  monthly: z
    .array(monthlyCollectedSchema)
    .length(REPORT_MONTHS)
    .nullable()
    .meta({ description: "Null without the `money` permission" }),
  lateTop: z
    .array(homeLateRowSchema)
    .max(HOME_LATE_ROWS)
    .nullable()
    .meta({ description: "Biggest balance first. Null without the `money` permission" }),
});

/** Parsed workshop home. */
export type WorkshopHome = z.infer<typeof workshopHomeSchema>;

/** Parsed appointment row. */
export type HomeAppointment = z.infer<typeof homeAppointmentSchema>;

/** Parsed late-payment row. */
export type HomeLateRow = z.infer<typeof homeLateRowSchema>;
