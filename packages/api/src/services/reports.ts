/** Use cases of the reports (FR-WS-12, ADR-449): preview, issue with a number, list the previous ones and open one again. */
import {
  type CreateReportInput,
  type IssuedReport,
  type ListReportsQuery,
  type Page,
  type PreviewReportInput,
  type ReportListItem,
  type PreviewReportResponse,
  type ReportData,
  type ReportInclude,
  type ReportKind,
} from "@tafsila/schemas";
import { cairoDay } from "../domain/cairo-day";
import { AppError, NotFoundError } from "../domain/errors";
import { buildIncome, buildStatement, formatReportNumber, yearOf } from "../domain/reports";
import type { ClientRepository } from "../ports/client-repository";
import type { Clock } from "../ports/clock";
import type { MeasurementSetRepository } from "../ports/measurement-set-repository";
import type { OrderPaymentReportRepository } from "../ports/order-payment-report-repository";
import type { ProfileRepository } from "../ports/profile-repository";
import type { ReportRepository, StoredReport } from "../ports/report-repository";
import type { AuthContext } from "../ports/token-verifier";
import type { WorkshopProfileRepository } from "../ports/workshop-profile-repository";
import { getWorkshopProfile } from "./workshop-profile";

/** Ports the report use cases need; "today" comes from the clock, in Cairo. */
export interface ReportDeps {
  readonly reports: ReportRepository;
  readonly clients: ClientRepository;
  readonly measurementSets: MeasurementSetRepository;
  readonly orderPaymentReports: OrderPaymentReportRepository;
  readonly workshopProfiles: WorkshopProfileRepository;
  readonly profiles: ProfileRepository;
  readonly clock: Clock;
}

/** What a report is built from: the same fields whether it is previewed, issued or opened again. */
interface ReportParams {
  readonly kind: ReportKind;
  readonly clientId: string | null;
  readonly from: string;
  readonly to: string;
  readonly include: ReportInclude;
}

/**
 * Refuses a caller who lacks `reports`, or `money` for the reports that show amounts.
 *
 * @param deps - Report repository.
 * @param ctx - Verified caller.
 * @param kind - The report kind.
 * @throws {AppError} FORBIDDEN.
 */
async function assertAllowed(deps: Pick<ReportDeps, "reports">, ctx: AuthContext, kind: ReportKind) {
  const needsMoney = kind !== "measurement_card";
  const [reports, money] = await Promise.all([
    deps.reports.can(ctx, "reports"),
    needsMoney ? deps.reports.can(ctx, "money") : Promise.resolve(true),
  ]);
  if (!reports || !money) throw new AppError("FORBIDDEN");
}

/**
 * Reads the client a report is about.
 *
 * @param deps - Client repository.
 * @param ctx - Verified caller.
 * @param clientId - Client id, or null.
 * @returns The client.
 * @throws {NotFoundError} When the client is missing, deleted or another workshop's.
 */
async function clientOf(deps: Pick<ReportDeps, "clients">, ctx: AuthContext, clientId: string | null) {
  const client = clientId === null ? undefined : await deps.clients.get(ctx, clientId);
  if (!client) throw new NotFoundError("client");
  return client;
}

/**
 * Builds the data of a report from today's data; preview, issue and reopen all go through here so they cannot differ.
 *
 * @param deps - Ports.
 * @param ctx - Verified caller.
 * @param params - Kind, client, period and options.
 * @returns The report data.
 * @throws {NotFoundError} When the client is not the caller's.
 */
export async function buildReport(
  deps: ReportDeps,
  ctx: AuthContext,
  params: ReportParams,
): Promise<ReportData> {
  const { kind, from, to, include } = params;
  const profile = await getWorkshopProfile(deps, ctx);
  const common = {
    header: { name: profile.displayName, area: profile.area, phone: profile.phone },
    from,
    to,
    include,
  };
  if (kind === "workshop_income") {
    const rows = await deps.orderPaymentReports.collected(ctx, from, to);
    return { kind, ...common, ...buildIncome(rows, from, to, include) };
  }
  const client = await clientOf(deps, ctx, params.clientId);
  const identity = { id: client.id, name: client.name, phone: client.phone, area: client.area };
  if (kind === "client_statement") {
    const ledger = await deps.reports.clientLedger(ctx, client.id);
    return { kind, ...common, client: identity, ...buildStatement(ledger, from, to, include) };
  }
  const newest = await deps.measurementSets.list(ctx, { clientId: client.id, limit: 1, offset: 0 });
  const set = newest.items[0];
  return {
    kind,
    ...common,
    client: { ...identity, notes: include.notes ? client.notes : null },
    set: set
      ? {
          id: set.id,
          label: set.label,
          sizeLabel: set.sizeLabel,
          measurements: set.measurements,
          createdAt: set.createdAt,
        }
      : null,
  };
}

/**
 * Shows what a report would contain now; nothing is stored and no number is taken.
 *
 * @param deps - Ports.
 * @param ctx - Verified caller.
 * @param input - Validated body.
 * @returns The report data.
 * @throws {AppError} FORBIDDEN when a permission is missing.
 */
export async function previewReport(
  deps: ReportDeps,
  ctx: AuthContext,
  input: PreviewReportInput,
): Promise<PreviewReportResponse> {
  await assertAllowed(deps, ctx, input.kind);
  return { report: await buildReport(deps, ctx, { ...input, clientId: input.clientId ?? null }) };
}

/**
 * Shapes a stored report and its data as the API returns it.
 *
 * @param stored - The logged report.
 * @param report - Its data.
 * @returns The issued report.
 */
function toIssued(stored: StoredReport, report: ReportData): IssuedReport {
  return {
    id: stored.id,
    number: formatReportNumber(stored.year, stored.seq),
    sentVia: stored.sentVia,
    createdAt: stored.createdAt,
    report,
  };
}

/**
 * Issues a report: builds it, then logs it with the next number of the workshop and the Cairo year of today.
 * The data is built first, so a refused client takes no number.
 *
 * @param deps - Ports.
 * @param ctx - Verified caller.
 * @param input - Validated body.
 * @returns The report with its number.
 * @throws {AppError} FORBIDDEN when a permission is missing.
 * @throws {NotFoundError} When the client is not the caller's.
 */
export async function issueReport(
  deps: ReportDeps,
  ctx: AuthContext,
  input: CreateReportInput,
): Promise<IssuedReport> {
  await assertAllowed(deps, ctx, input.kind);
  const params = { ...input, clientId: input.clientId ?? null };
  const report = await buildReport(deps, ctx, params);
  const stored = await deps.reports.issue(ctx, {
    ...params,
    year: yearOf(cairoDay(deps.clock.now())),
    sentVia: input.sentVia ?? null,
  });
  return toIssued(stored, report);
}

/**
 * Lists the previous reports, newest first.
 *
 * @param deps - Report repository.
 * @param ctx - Verified caller.
 * @param query - Paging.
 * @returns One page.
 * @throws {AppError} FORBIDDEN without the `reports` permission.
 */
export async function listReports(
  deps: Pick<ReportDeps, "reports">,
  ctx: AuthContext,
  query: ListReportsQuery,
): Promise<Page<ReportListItem>> {
  if (!(await deps.reports.can(ctx, "reports"))) throw new AppError("FORBIDDEN");
  const { rows, total } = await deps.reports.list(ctx, query);
  return {
    items: rows.map((row) => ({
      id: row.id,
      number: formatReportNumber(row.year, row.seq),
      kind: row.kind,
      client: row.clientId && row.clientName ? { id: row.clientId, name: row.clientName } : null,
      from: row.from,
      to: row.to,
      sentVia: row.sentVia,
      createdAt: row.createdAt,
    })),
    total,
    limit: query.limit,
    offset: query.offset,
  };
}

/**
 * Opens a logged report again: the number, period and options are the stored ones, the data is today's.
 *
 * @param deps - Ports.
 * @param ctx - Verified caller.
 * @param id - Report id.
 * @returns The report regenerated from today's data.
 * @throws {AppError} REPORT_NOT_FOUND, or FORBIDDEN when a permission is missing.
 * @throws {NotFoundError} When the client has been deleted since.
 */
export async function getReport(deps: ReportDeps, ctx: AuthContext, id: string): Promise<IssuedReport> {
  const stored = await deps.reports.get(ctx, id);
  if (!stored) throw new AppError("REPORT_NOT_FOUND");
  await assertAllowed(deps, ctx, stored.kind);
  return toIssued(stored, await buildReport(deps, ctx, stored));
}
