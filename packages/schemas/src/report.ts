/** Report contract for /api/reports (SRS FR-WS-12, ADR-449): the data behind the client statement, the measurement card and the workshop income, and the log of issued reports. */
import { z } from "zod";
import { measurementsSchema } from "./measurements";
import { orderPaymentMethodSchema } from "./order-payment";
import { orderStageSchema } from "./order";
import { pageOf, pageQuerySchema } from "./pagination";

/** Longest period a report may cover, in days (inclusive of both ends). */
export const MAX_REPORT_DAYS = 366;
/** Milliseconds in a day. */
const DAY_MS = 86_400_000;

/** The kinds of report this API serves; `team_production` joins when the team screens arrive (#442). */
export const REPORT_KINDS = ["client_statement", "measurement_card", "workshop_income"] as const;

/** One report kind. */
export const reportKindSchema = z.enum(REPORT_KINDS).meta({ example: "client_statement" });

/** Parsed report kind. */
export type ReportKind = z.infer<typeof reportKindSchema>;

/** The kinds that are about one client. */
export const CLIENT_REPORT_KINDS: readonly ReportKind[] = ["client_statement", "measurement_card"];

/** How an issued report left the workshop; set by the screen when it is sent or printed. */
export const REPORT_SENT_VIA = ["whatsapp", "print"] as const;

/** A calendar day in Cairo, `YYYY-MM-DD`. */
const daySchema = z.iso.date().meta({ example: "2026-12-01" });

/** Which parts of a report are shown; every part is on unless it is switched off. Unknown keys are refused. */
export const reportIncludeSchema = z.strictObject({
  orders: z.boolean().default(true).meta({ description: "Statement: the orders list" }),
  payments: z
    .boolean()
    .default(true)
    .meta({ description: "Statement: payment lines; income: split by method and month" }),
  totals: z.boolean().default(true).meta({ description: "Statement and income: the totals" }),
  notes: z
    .boolean()
    .default(true)
    .meta({ description: "Statement: payment notes; card: the client's notes" }),
});

/** Parsed include options with every part filled in. */
export type ReportInclude = z.infer<typeof reportIncludeSchema>;

/**
 * Whole days a period covers, counting both ends.
 *
 * @param from - First day.
 * @param to - Last day.
 * @returns The count (1 for a single day).
 */
function periodLength(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;
}

/**
 * The rules that need several fields: an ordered, bounded period and a client exactly for the client reports.
 *
 * @param value - The body fields.
 * @param ctx - Zod context to add issues to.
 */
function checkReportBody(
  value: { kind: ReportKind; clientId?: string; from: string; to: string },
  ctx: z.RefinementCtx,
): void {
  if (value.from > value.to) {
    ctx.addIssue({ code: "custom", message: "from must not be after to", path: ["from"] });
  } else if (periodLength(value.from, value.to) > MAX_REPORT_DAYS) {
    ctx.addIssue({ code: "custom", message: `the period is at most ${MAX_REPORT_DAYS} days`, path: ["to"] });
  }
  const isClientKind = CLIENT_REPORT_KINDS.includes(value.kind);
  if (isClientKind && value.clientId === undefined) {
    ctx.addIssue({ code: "custom", message: "clientId is required for this report", path: ["clientId"] });
  }
  if (!isClientKind && value.clientId !== undefined) {
    ctx.addIssue({ code: "custom", message: "this report is not about one client", path: ["clientId"] });
  }
}

/** Fields of the preview body, before the cross-field rules. */
const previewFields = {
  kind: reportKindSchema,
  clientId: z.uuid().optional().meta({ example: "00000000-0000-4000-8000-0000000000a1" }),
  from: daySchema,
  to: daySchema,
  include: reportIncludeSchema.prefault({}),
};

/** Body of POST /api/reports/preview: what the report would show now; nothing is stored. */
export const previewReportInputSchema = z.object(previewFields).superRefine(checkReportBody);

/** Parsed preview body. */
export type PreviewReportInput = z.infer<typeof previewReportInputSchema>;

/** Body of POST /api/reports: the same fields plus how it was sent, when the screen already knows. */
export const createReportInputSchema = z
  .object({ ...previewFields, sentVia: z.enum(REPORT_SENT_VIA).optional() })
  .superRefine(checkReportBody);

/** Parsed issue body. */
export type CreateReportInput = z.infer<typeof createReportInputSchema>;

/** The workshop's name and contact at the top of every report. */
export const reportHeaderSchema = z.object({
  name: z.string().meta({ example: "ورشة الأناقة" }),
  area: z.string().nullable().meta({ example: "Nasr City" }),
  phone: z.string().nullable().meta({ example: "+201000000002" }),
});

/** The client a report is about. */
const reportClientSchema = z.object({
  id: z.uuid(),
  name: z.string().meta({ example: "منى" }),
  phone: z.string().nullable(),
  area: z.string().nullable(),
});

/** Fields every report carries. */
const commonFields = {
  header: reportHeaderSchema,
  from: daySchema,
  to: daySchema,
  include: reportIncludeSchema,
};

/** One order line of a client statement. */
export const statementOrderSchema = z.object({
  id: z.uuid(),
  number: z.number().int(),
  title: z.string(),
  stage: orderStageSchema,
  createdOn: daySchema,
  pricePiastres: z.number().int().min(0),
  paidPiastres: z.number().int().min(0).meta({ description: "Live payments of the order to date" }),
  remainingPiastres: z.number().int().min(0),
});

/** One payment line of a client statement. */
export const statementPaymentSchema = z.object({
  id: z.uuid(),
  orderId: z.uuid(),
  orderNumber: z.number().int(),
  paidOn: daySchema,
  method: orderPaymentMethodSchema,
  amountPiastres: z.number().int().min(1),
  note: z.string().nullable(),
});

/** Totals of a client statement over the orders it lists. */
export const statementTotalsSchema = z.object({
  pricePiastres: z.number().int().min(0).meta({ description: "Sum of the listed orders' prices" }),
  paidPiastres: z.number().int().min(0).meta({ description: "Live payments of the listed orders to date" }),
  paidInPeriodPiastres: z.number().int().min(0).meta({ description: "Payments paid inside the period" }),
  remainingPiastres: z.number().int().min(0),
});

/** Client statement: the orders created or paid in the period, the payments and the totals. */
export const clientStatementSchema = z.object({
  kind: z.literal("client_statement"),
  ...commonFields,
  client: reportClientSchema,
  orders: z.array(statementOrderSchema).nullable(),
  payments: z.array(statementPaymentSchema).nullable(),
  totals: statementTotalsSchema.nullable(),
});

/** Measurement card: the client's newest set. */
export const measurementCardSchema = z.object({
  kind: z.literal("measurement_card"),
  ...commonFields,
  client: reportClientSchema.extend({ notes: z.string().nullable() }),
  set: z
    .object({
      id: z.uuid(),
      label: z.string(),
      sizeLabel: z.string().nullable(),
      measurements: measurementsSchema,
      createdAt: z.iso.datetime(),
    })
    .nullable()
    .meta({ description: "Null when the client has no saved set" }),
});

/** Workshop income: payments in the period by method and by month. */
export const workshopIncomeSchema = z.object({
  kind: z.literal("workshop_income"),
  ...commonFields,
  totals: z
    .object({ collectedPiastres: z.number().int().min(0), paymentCount: z.number().int().min(0) })
    .nullable(),
  byMethod: z
    .array(
      z.object({
        method: orderPaymentMethodSchema,
        amountPiastres: z.number().int().min(0),
        percent: z.number().int().min(0).max(100),
      }),
    )
    .nullable(),
  byMonth: z
    .array(
      z.object({ month: z.string().meta({ example: "2026-12" }), amountPiastres: z.number().int().min(0) }),
    )
    .nullable(),
});

/** Parsed client statement. */
export type ClientStatement = z.infer<typeof clientStatementSchema>;

/** Parsed order line of a client statement. */
export type StatementOrder = z.infer<typeof statementOrderSchema>;

/** Parsed payment line of a client statement. */
export type StatementPayment = z.infer<typeof statementPaymentSchema>;

/** Parsed measurement card. */
export type MeasurementCard = z.infer<typeof measurementCardSchema>;

/** Parsed workshop income. */
export type WorkshopIncome = z.infer<typeof workshopIncomeSchema>;

/** The data of one report, whichever its kind. */
export const reportDataSchema = z.discriminatedUnion("kind", [
  clientStatementSchema,
  measurementCardSchema,
  workshopIncomeSchema,
]);

/** Parsed report data. */
export type ReportData = z.infer<typeof reportDataSchema>;

/** Response of POST /api/reports/preview. */
export const previewReportResponseSchema = z.object({ report: reportDataSchema });

/** Parsed preview response. */
export type PreviewReportResponse = z.infer<typeof previewReportResponseSchema>;

/** Response of POST /api/reports and GET /api/reports/{id}: the data and what was fixed when it was issued. */
export const issuedReportSchema = z.object({
  id: z.uuid(),
  number: z
    .string()
    .regex(/^\d{4}\/\d{3,}$/)
    .meta({ example: "2026/001", description: "Per workshop and year, never reused" }),
  sentVia: z.enum(REPORT_SENT_VIA).nullable(),
  createdAt: z.iso.datetime({ offset: true }).meta({ example: "2026-12-17T10:00:00.000Z" }),
  report: reportDataSchema,
});

/** Parsed issued report. */
export type IssuedReport = z.infer<typeof issuedReportSchema>;

/** Query of GET /api/reports. */
export const listReportsQuerySchema = pageQuerySchema;

/** Parsed list query. */
export type ListReportsQuery = z.infer<typeof listReportsQuerySchema>;

/** One line of the previous reports. */
export const reportListItemSchema = z.object({
  id: z.uuid(),
  number: z.string().meta({ example: "2026/001" }),
  kind: reportKindSchema,
  client: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  from: daySchema,
  to: daySchema,
  sentVia: z.enum(REPORT_SENT_VIA).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});

/** Parsed list line. */
export type ReportListItem = z.infer<typeof reportListItemSchema>;

/** Response of GET /api/reports, newest first. */
export const reportPageSchema = pageOf(reportListItemSchema);
