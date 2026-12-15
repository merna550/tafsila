/** Use cases of the workshop size charts (FR-WS-14, FR-WS-15): list, read, create (standard, copy or CSV), replace, delete, grade and export. */
import {
  MAX_CHART_SIZES,
  MEASUREMENT_FIELDS,
  OPTIONAL_MEASUREMENT_FIELDS,
  sizeChartSchema,
  type CreateSizeChartInput,
  type GradeSizeChartInput,
  type SizeChart,
  type UpdateWorkshopSizeChartInput,
  type WorkshopSizeChart,
  type WorkshopSizeChartItem,
  type WorkshopSizeChartResult,
} from "@tafsila/schemas";
import { gradeChart, readChartCsv, sortSizes, withBom, writeChartCsv } from "@tafsila/utils";
import { AppError, NotFoundError, SizeChartCsvInvalidError, ValidationError } from "../domain/errors";
import { checkSizeChart } from "../domain/size-chart-check";
import type { SizeChartRepository, WorkshopChartDraft } from "../ports/size-chart-repository";
import type { AuthContext } from "../ports/token-verifier";

/** What every use case here needs. */
export interface ChartDeps {
  /** Size chart repository. */
  readonly sizeCharts: SizeChartRepository;
}

/** The measurement names a chart CSV may hold. */
const CSV_NAMES = { fields: MEASUREMENT_FIELDS, optional: OPTIONAL_MEASUREMENT_FIELDS };

/** The size a chart starts with when it has one: the usual "M". */
const USUAL_BASE = "M";

/**
 * Lists the system chart and the caller's own charts.
 *
 * @param deps - Size chart repository.
 * @param ctx - Verified caller.
 * @returns The list items.
 */
export async function listSizeCharts(
  deps: ChartDeps,
  ctx: AuthContext,
): Promise<{ items: WorkshopSizeChartItem[] }> {
  return { items: await deps.sizeCharts.listWorkshop(ctx) };
}

/**
 * Reads a chart the caller may see.
 *
 * @param deps - Size chart repository.
 * @param ctx - Verified caller.
 * @param id - Chart id.
 * @returns The chart.
 * @throws {NotFoundError} When missing or another workshop's.
 */
export async function getSizeChart(
  deps: ChartDeps,
  ctx: AuthContext,
  id: string,
): Promise<WorkshopSizeChart> {
  const chart = await deps.sizeCharts.getWorkshop(ctx, id);
  if (!chart) throw new NotFoundError("size chart");
  return chart;
}

/**
 * Reads a chart the caller may change: hers, never the system chart.
 *
 * @param deps - Size chart repository.
 * @param ctx - Verified caller.
 * @param id - Chart id.
 * @returns The chart.
 * @throws {NotFoundError} When missing or another workshop's.
 * @throws {AppError} FORBIDDEN for a system chart (it is visible, so 404 would be wrong).
 */
async function getOwnedChart(deps: ChartDeps, ctx: AuthContext, id: string): Promise<WorkshopSizeChart> {
  const chart = await getSizeChart(deps, ctx, id);
  if (chart.isSystem) throw new AppError("FORBIDDEN");
  return chart;
}

/**
 * Picks the base size of a new chart: "M" when it has one, else the middle size.
 *
 * @param sizeOrder - Size labels in reading order.
 * @returns A label of the order.
 */
function defaultBase(sizeOrder: readonly string[]): string {
  return sizeOrder.includes(USUAL_BASE)
    ? USUAL_BASE
    : (sizeOrder[Math.floor((sizeOrder.length - 1) / 2)] as string);
}

/**
 * Checks the sizes against the shape contract (ranges, 18 measurements).
 *
 * @param raw - Sizes built by the service.
 * @returns The typed chart.
 * @throws {ValidationError} VALIDATION_FAILED with the path of the first bad cell per size.
 */
function parseSizes(raw: unknown): SizeChart {
  const parsed = sizeChartSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const fields: Record<string, string> = {};
  for (const issue of parsed.error.issues) fields[`sizes.${issue.path.join(".")}`] ??= issue.message;
  throw new ValidationError(fields);
}

/**
 * Checks that the order and the sizes name the same labels, that there are at most 30, and that the base is one of them.
 *
 * @param sizeOrder - Size labels in reading order.
 * @param sizes - The chart.
 * @param baseSize - The base size.
 * @throws {ValidationError} VALIDATION_FAILED naming the field.
 */
function assertConsistent(sizeOrder: readonly string[], sizes: SizeChart, baseSize: string): void {
  const keys = Object.keys(sizes);
  if (sizeOrder.length > MAX_CHART_SIZES)
    throw new ValidationError({ sizeOrder: `At most ${MAX_CHART_SIZES} sizes` });
  if (keys.length !== sizeOrder.length || keys.some((key) => !sizeOrder.includes(key))) {
    throw new ValidationError({ sizeOrder: "sizeOrder and the sizes must name the same labels" });
  }
  if (!sizeOrder.includes(baseSize))
    throw new ValidationError({ baseSize: "The base size must be one of the sizes" });
}

/**
 * Builds the chart a new workshop chart starts from.
 *
 * @param deps - Size chart repository.
 * @param ctx - Verified caller.
 * @param from - Where the chart comes from.
 * @returns Sizes and their order.
 * @throws {NotFoundError} For a copy of a chart she cannot see.
 * @throws {AppError} SIZE_CHART_NOT_FOUND when there is no standard chart; SIZE_CHART_CSV_INVALID for an unreadable file.
 */
async function startingChart(
  deps: ChartDeps,
  ctx: AuthContext,
  from: CreateSizeChartInput["from"],
): Promise<{ sizes: SizeChart; sizeOrder: string[] }> {
  if (from.kind === "standard") {
    const standard = await deps.sizeCharts.getDefault(ctx);
    if (!standard) throw new AppError("SIZE_CHART_NOT_FOUND");
    return { sizes: standard.sizes, sizeOrder: sortSizes(Object.keys(standard.sizes)) };
  }
  if (from.kind === "copy") {
    const source = await getSizeChart(deps, ctx, from.chartId);
    return { sizes: source.sizes, sizeOrder: [...source.sizeOrder] };
  }
  const read = readChartCsv(from.csv, CSV_NAMES);
  if (read.problems.length > 0) throw new SizeChartCsvInvalidError(read.problems);
  const sizes = parseSizes(
    Object.fromEntries(read.sizes.map((size) => [size, { unit: "mm", ...read.values[size] }])),
  );
  return { sizes, sizeOrder: [...read.sizes] };
}

/**
 * Creates a chart from the standard chart, a copy or a CSV file.
 *
 * @param deps - Size chart repository.
 * @param ctx - Verified caller (the owner).
 * @param input - Name, labelling, optional base size and the source.
 * @returns The saved chart and the engine's warnings.
 * @throws {AppError} SIZE_CHART_INVALID when a size has an engine error; the others as in `startingChart`.
 */
export async function createSizeChart(
  deps: ChartDeps,
  ctx: AuthContext,
  input: CreateSizeChartInput,
): Promise<WorkshopSizeChartResult> {
  const { sizes, sizeOrder } = await startingChart(deps, ctx, input.from);
  const baseSize = input.baseSize ?? defaultBase(sizeOrder);
  assertConsistent(sizeOrder, sizes, baseSize);
  const warnings = checkSizeChart(sizes);
  const chart = await deps.sizeCharts.createWorkshop(ctx, {
    name: input.name,
    labelling: input.labelling,
    sizeOrder,
    baseSize,
    sizes,
    edited: {},
  });
  return { chart, warnings };
}

/**
 * Finds the cells a person changed by hand: every cell of a size that already existed and now differs from the stored
 * value, added to the cells marked before. The base row is the source of grading, so it is never marked.
 *
 * @param before - The stored chart.
 * @param input - The new chart.
 * @returns Size label to measurement names.
 */
export function markEdited(
  before: WorkshopSizeChart,
  input: Pick<UpdateWorkshopSizeChartInput, "sizes" | "baseSize">,
): WorkshopSizeChart["edited"] {
  const edited: Record<string, string[]> = {};
  for (const [size, row] of Object.entries(input.sizes)) {
    const old = before.sizes[size] as Record<string, unknown> | undefined;
    if (size === input.baseSize || old === undefined) continue;
    const cells = new Set<string>(before.edited[size] ?? []);
    for (const field of MEASUREMENT_FIELDS) {
      if ((row as Record<string, unknown>)[field] !== old[field]) cells.add(field);
    }
    if (cells.size > 0) edited[size] = [...cells];
  }
  return edited as WorkshopSizeChart["edited"];
}

/**
 * Saves a draft over one of her charts.
 *
 * @param deps - Size chart repository.
 * @param ctx - Verified caller.
 * @param id - Chart id.
 * @param draft - The whole new chart.
 * @returns The saved chart.
 * @throws {NotFoundError} When the chart vanished meanwhile.
 */
async function save(
  deps: ChartDeps,
  ctx: AuthContext,
  id: string,
  draft: WorkshopChartDraft,
): Promise<WorkshopSizeChart> {
  const saved = await deps.sizeCharts.replaceWorkshop(ctx, id, draft);
  if (!saved) throw new NotFoundError("size chart");
  return saved;
}

/**
 * Replaces one of her charts (name, labelling, base size, order and every cell) and marks the changed cells as edited.
 *
 * @param deps - Size chart repository.
 * @param ctx - Verified caller.
 * @param id - Chart id.
 * @param input - The whole new chart.
 * @returns The saved chart and the engine's warnings.
 * @throws {NotFoundError} When missing or another workshop's.
 * @throws {AppError} FORBIDDEN for the system chart; SIZE_CHART_INVALID when a size has an engine error.
 */
export async function replaceSizeChart(
  deps: ChartDeps,
  ctx: AuthContext,
  id: string,
  input: UpdateWorkshopSizeChartInput,
): Promise<WorkshopSizeChartResult> {
  const before = await getOwnedChart(deps, ctx, id);
  assertConsistent(input.sizeOrder, input.sizes, input.baseSize);
  const warnings = checkSizeChart(input.sizes);
  const chart = await save(deps, ctx, id, {
    name: input.name,
    labelling: input.labelling,
    sizeOrder: input.sizeOrder,
    baseSize: input.baseSize,
    sizes: input.sizes,
    edited: markEdited(before, input),
  });
  return { chart, warnings };
}

/**
 * Deletes one of her charts.
 *
 * @param deps - Size chart repository.
 * @param ctx - Verified caller.
 * @param id - Chart id.
 * @throws {NotFoundError} When missing or another workshop's.
 * @throws {AppError} FORBIDDEN for the system chart.
 */
export async function deleteSizeChart(deps: ChartDeps, ctx: AuthContext, id: string): Promise<void> {
  await getOwnedChart(deps, ctx, id);
  if (!(await deps.sizeCharts.removeWorkshop(ctx, id))) throw new NotFoundError("size chart");
}

/**
 * Grades a chart from its base size. With `apply` false nothing is saved (any visible chart may be previewed).
 *
 * @param deps - Size chart repository.
 * @param ctx - Verified caller.
 * @param id - Chart id.
 * @param input - Steps in millimetres per size and whether to save.
 * @returns The graded chart and the engine's warnings.
 * @throws {AppError} FORBIDDEN when applying to the system chart; SIZE_CHART_INVALID when a graded size has an engine error.
 * @throws {ValidationError} VALIDATION_FAILED when a graded value leaves the allowed range.
 */
export async function gradeSizeChart(
  deps: ChartDeps,
  ctx: AuthContext,
  id: string,
  input: GradeSizeChartInput,
): Promise<WorkshopSizeChartResult> {
  const chart = input.apply ? await getOwnedChart(deps, ctx, id) : await getSizeChart(deps, ctx, id);
  const graded = parseSizes(
    gradeChart({
      sizes: chart.sizes,
      sizeOrder: chart.sizeOrder,
      baseSize: chart.baseSize,
      edited: chart.edited,
      steps: input.steps,
    }),
  );
  const warnings = checkSizeChart(graded);
  if (!input.apply) return { chart: { ...chart, sizes: graded }, warnings };
  const saved = await save(deps, ctx, id, {
    name: chart.name,
    labelling: chart.labelling,
    sizeOrder: chart.sizeOrder,
    baseSize: chart.baseSize,
    edited: chart.edited,
    sizes: graded,
  });
  return { chart: saved, warnings };
}

/** A CSV file ready to send. */
export interface ChartCsvFile {
  /** File name for the download (UTF-8, may be Arabic). */
  readonly filename: string;
  /** The text, starting with a byte order mark so Excel shows Arabic. */
  readonly csv: string;
}

/**
 * Writes a chart as a CSV file (centimetres, sizes in reading order).
 *
 * @param deps - Size chart repository.
 * @param ctx - Verified caller.
 * @param id - Chart id.
 * @returns The file name and text.
 * @throws {NotFoundError} When missing or another workshop's.
 */
export async function exportSizeChart(deps: ChartDeps, ctx: AuthContext, id: string): Promise<ChartCsvFile> {
  const chart = await getSizeChart(deps, ctx, id);
  return {
    filename: `${chart.name}.csv`,
    csv: withBom(writeChartCsv(chart.sizes, chart.sizeOrder, MEASUREMENT_FIELDS)),
  };
}
