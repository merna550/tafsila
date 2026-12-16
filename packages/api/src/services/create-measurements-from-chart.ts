/** Use case: a measurement set from a workshop chart row plus at most one changed value (FR-WS-07). */
import type { CreateSetFromChartInput, MeasurementSet, Measurements } from "@tafsila/schemas";
import { NotFoundError } from "../domain/errors";
import type { MeasurementSetRepository } from "../ports/measurement-set-repository";
import type { AuthContext } from "../ports/token-verifier";
import { getSizeChart, type ChartDeps } from "./workshop-size-charts";
import { saveMeasurementSet } from "./save-measurement-set";

/** What the use case needs: the charts and the measurement sets. */
export interface FromChartDeps extends ChartDeps {
  /** Measurement set repository. */
  readonly measurementSets: MeasurementSetRepository;
}

/** Longest label a set may have (as in the contract). */
const MAX_LABEL = 120;

/** Separator between chart name and size in the label. */
const LABEL_SEPARATOR = " · ";

/**
 * Writes the label of the new set, "<chart> · <size>", shortening the chart name so the label fits.
 *
 * @param chartName - The chart's name.
 * @param size - The size label.
 * @returns The label (at most 120 characters).
 */
function setLabel(chartName: string, size: string): string {
  const tail = `${LABEL_SEPARATOR}${size}`;
  return `${chartName.slice(0, Math.max(1, MAX_LABEL - tail.length))}${tail}`;
}

/**
 * Creates a measurement set equal to one chart row, with the override applied. The chart stores millimetres, as sets do,
 * so no conversion happens. The engine's rules run in `saveMeasurementSet`, so a bad override gives MEASUREMENTS_INVALID.
 *
 * @param deps - Charts and measurement sets.
 * @param ctx - Verified caller.
 * @param input - Chart, size, optional client and overrides in mm.
 * @returns The stored set with its warnings.
 * @throws {NotFoundError} When the chart, the size or the client is not hers.
 * @throws {MeasurementsInvalidError} When the engine finds a blocking problem (nothing is stored).
 */
export async function createMeasurementsFromChart(
  deps: FromChartDeps,
  ctx: AuthContext,
  input: CreateSetFromChartInput,
): Promise<MeasurementSet> {
  const chart = await getSizeChart(deps, ctx, input.chartId);
  const row = chart.sizes[input.size];
  if (!row) throw new NotFoundError("size");
  const measurements: Measurements = { ...row, ...input.overrides };
  return saveMeasurementSet(deps, ctx, {
    ...(input.clientId === undefined ? {} : { clientId: input.clientId }),
    label: setLabel(chart.name, input.size),
    sizeLabel: input.size,
    measurements,
  });
}
