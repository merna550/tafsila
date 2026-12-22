/** Payment report contract for /api/order-payments (SRS FR-WS-09, FR-WS-10): the list, the period summary and the outstanding balances. */
import { z } from "zod";
import { orderPaymentMethodSchema, ORDER_PAYMENT_METHODS } from "./order-payment";
import { pageOf, pageQuerySchema } from "./pagination";

/** Longest search text accepted. */
const MAX_SEARCH_LENGTH = 100;
/** Months in the collected-per-month series (this month and the five before). */
export const REPORT_MONTHS = 6;

/** A calendar day in Cairo, `YYYY-MM-DD`. */
const dayQuery = z.iso.date().meta({ example: "2026-12-01" });

/**
 * Whether a period does not end before it starts.
 *
 * @param value - The query with its optional days.
 * @returns True when the period is ordered or open-ended.
 */
const periodOrdered = (value: { from?: string; to?: string }): boolean =>
  value.from === undefined || value.to === undefined || value.from <= value.to;

/** Message of a reversed period. */
const PERIOD_ISSUE = { message: "from must not be after to", path: ["from"] };

/** Query of GET /api/order-payments/summary: a Cairo-day period, this month so far by default. */
export const paymentSummaryQuerySchema = z
  .object({
    from: dayQuery.optional().meta({ description: "First day (Cairo), default the first of this month" }),
    to: dayQuery.optional().meta({ description: "Last day (Cairo), default today" }),
  })
  .refine(periodOrdered, PERIOD_ISSUE);

/** Parsed summary query. */
export type PaymentSummaryQuery = z.infer<typeof paymentSummaryQuerySchema>;

/** Query of GET /api/order-payments: paging plus a period, a method and a text search. */
export const paymentListQuerySchema = pageQuerySchema
  .extend({
    from: dayQuery.optional().meta({ description: "Only payments paid on or after this Cairo day" }),
    to: dayQuery.optional().meta({ description: "Only payments paid on or before this Cairo day" }),
    method: orderPaymentMethodSchema.optional(),
    q: z.string().trim().min(1).max(MAX_SEARCH_LENGTH).optional().meta({
      description:
        "Search in the client's name and the order's title; digits (with an optional #) match the order number",
    }),
  })
  .refine(periodOrdered, PERIOD_ISSUE);

/** Parsed list query. */
export type PaymentListQuery = z.infer<typeof paymentListQuerySchema>;

/** What a payment was for the order: the first of several, a later one, or the one that completed the price. */
export const PAYMENT_STATUSES = ["deposit", "partial", "full"] as const;

/** One payment status. */
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES).meta({ example: "deposit" });

/** Parsed payment status. */
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

/** A client as the reports show it. */
const reportClientSchema = z.object({
  id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000b1" }),
  name: z.string().meta({ example: "منى" }),
});

/** One line of the payments page: a live payment with its client, its order and its status. */
export const paymentListItemSchema = z.object({
  id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000e1" }),
  orderId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000c2" }),
  orderNumber: z.number().int().meta({ example: 1002 }),
  orderTitle: z.string().meta({ example: "عباية زفاف" }),
  client: reportClientSchema,
  amountPiastres: z.number().int().meta({ example: 60000 }),
  method: orderPaymentMethodSchema,
  paidOn: z.iso.date().meta({ example: "2026-12-01" }),
  receivedBy: z.string().meta({ example: "منى" }),
  note: z.string().nullable().meta({ example: "عربون" }),
  status: paymentStatusSchema,
  createdAt: z.iso.datetime({ offset: true }).meta({ example: "2026-12-01T10:00:00.000Z" }),
});

/** Parsed payment list item. */
export type PaymentListItem = z.infer<typeof paymentListItemSchema>;

/** Response of GET /api/order-payments, newest first. */
export const paymentPageSchema = pageOf(paymentListItemSchema);

/** Share of the collected money per method, whole percents that add up to 100 (all 0 when nothing was collected). */
export const methodSplitSchema = z.object(
  Object.fromEntries(
    ORDER_PAYMENT_METHODS.map((method) => [method, z.number().int().min(0).max(100)]),
  ) as Record<(typeof ORDER_PAYMENT_METHODS)[number], z.ZodNumber>,
);

/** Parsed method split. */
export type MethodSplit = z.infer<typeof methodSplitSchema>;

/** One month of the collected series. */
export const monthlyCollectedSchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .meta({ example: "2026-12" }),
  collectedPiastres: z.number().int().min(0).meta({ example: 215000 }),
});

/** Response of GET /api/order-payments/summary. */
export const paymentSummarySchema = z.object({
  from: z.iso.date().meta({ example: "2026-12-01" }),
  to: z.iso.date().meta({ example: "2026-12-16" }),
  collectedPiastres: z.number().int().min(0).meta({ description: "Live payments paid in the period" }),
  paymentCount: z.number().int().min(0),
  outstandingPiastres: z
    .number()
    .int()
    .min(0)
    .meta({ description: "Remaining on every order, delivered ones included" }),
  outstandingClients: z.number().int().min(0),
  late: z.object({
    amountPiastres: z
      .number()
      .int()
      .min(0)
      .meta({ description: "Remaining on late orders (ADR-410 point 5)" }),
    clients: z.number().int().min(0),
    orders: z.number().int().min(0),
  }),
  methodSplitPercent: methodSplitSchema,
  monthly: z
    .array(monthlyCollectedSchema)
    .length(REPORT_MONTHS)
    .meta({ description: "Oldest month first, today's month last" }),
});

/** Parsed payment summary. */
export type PaymentSummary = z.infer<typeof paymentSummarySchema>;

/** One client's balance. */
export const outstandingClientSchema = z.object({
  client: reportClientSchema,
  remainingPiastres: z.number().int().min(1),
  openOrders: z
    .number()
    .int()
    .min(1)
    .meta({ description: "Orders of this client that still have a remainder" }),
  oldestLateOrder: z
    .object({
      id: z.uuid(),
      number: z.number().int(),
      title: z.string(),
      dueDate: z.iso.date().nullable(),
      remainingPiastres: z.number().int().min(1).meta({ description: "What this order alone still owes" }),
    })
    .nullable()
    .meta({ description: "The late order due first, or null when none is late" }),
  daysLate: z.number().int().min(0).meta({
    description: "Days since the oldest late order's due date; 0 when none or delivered with no date passed",
  }),
});

/** Response of GET /api/order-payments/outstanding, the biggest balance first. */
export const outstandingResponseSchema = z.object({
  items: z.array(outstandingClientSchema),
  totalPiastres: z.number().int().min(0),
});

/** Parsed outstanding response. */
export type OutstandingResponse = z.infer<typeof outstandingResponseSchema>;
