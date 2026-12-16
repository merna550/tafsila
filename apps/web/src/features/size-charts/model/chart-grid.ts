/** Pure helpers of the size chart table: cell text, editing one cell, the step between sizes and the grading preview. */
import {
  MEASUREMENT_FIELDS,
  OPTIONAL_MEASUREMENT_FIELDS,
  type MeasurementField,
  type WorkshopSizeChart,
} from "@tafsila/schemas";
import { formatCm, gradeChart, parseCm, type CmParseError } from "@tafsila/utils";

/** The sizes of a chart: size label to measurements (millimetres). */
export type ChartSizes = WorkshopSizeChart["sizes"];

/** The measurement rows of the table, in the order the forms show them. */
export const GRID_FIELDS: readonly MeasurementField[] = MEASUREMENT_FIELDS;

/** Why a typed cell cannot be saved: a parse error or an empty required cell. */
export type CellError = CmParseError | "required";

/** What typing in one cell means. */
export type CellEdit =
  | { readonly kind: "unchanged" }
  | { readonly kind: "changed"; readonly sizes: ChartSizes }
  | { readonly kind: "error"; readonly error: CellError };

/**
 * Reads one measurement of one size.
 *
 * @param sizes - The chart.
 * @param size - Size label.
 * @param field - Measurement name.
 * @returns Millimetres, or undefined when empty.
 */
export function cellMm(sizes: ChartSizes, size: string, field: MeasurementField): number | undefined {
  const value = (sizes[size] as Record<string, unknown> | undefined)?.[field];
  return typeof value === "number" ? value : undefined;
}

/**
 * Text shown in a cell, in centimetres.
 *
 * @param sizes - The chart.
 * @param size - Size label.
 * @param field - Measurement name.
 * @returns The text, empty for an empty cell.
 */
export function cellText(sizes: ChartSizes, size: string, field: MeasurementField): string {
  const mm = cellMm(sizes, size, field);
  return mm === undefined ? "" : formatCm(mm);
}

/**
 * Applies what was typed in a cell to the chart.
 *
 * @param sizes - The chart.
 * @param size - Size label.
 * @param field - Measurement name.
 * @param text - Typed centimetres.
 * @returns Unchanged, the new chart, or why the text is not usable.
 */
export function editCell(sizes: ChartSizes, size: string, field: MeasurementField, text: string): CellEdit {
  const parsed = parseCm(text);
  const optional = OPTIONAL_MEASUREMENT_FIELDS.includes(field);
  if (parsed.kind === "error") return { kind: "error", error: parsed.error };
  if (parsed.kind === "empty" && !optional) return { kind: "error", error: "required" };
  const next = parsed.kind === "value" ? parsed.mm : undefined;
  if (next === cellMm(sizes, size, field)) return { kind: "unchanged" };
  const row: Record<string, unknown> = { ...(sizes[size] as object) };
  if (next === undefined) delete row[field];
  else row[field] = next;
  return { kind: "changed", sizes: { ...sizes, [size]: row } as ChartSizes };
}

/**
 * The difference between the base size and the size after it (or before it when the base is last), in centimetres.
 *
 * @param chart - The chart.
 * @param field - Measurement name.
 * @returns The text, empty when there is no neighbour or no value.
 */
export function stepText(
  chart: Pick<WorkshopSizeChart, "sizes" | "sizeOrder" | "baseSize">,
  field: MeasurementField,
): string {
  const at = chart.sizeOrder.indexOf(chart.baseSize);
  const other = chart.sizeOrder[at + 1] ?? chart.sizeOrder[at - 1];
  const base = cellMm(chart.sizes, chart.baseSize, field);
  const next = other === undefined ? undefined : cellMm(chart.sizes, other, field);
  if (base === undefined || next === undefined) return "";
  return formatCm(Math.abs(next - base));
}

/**
 * Previews grading with the same function the server uses.
 *
 * @param chart - The chart.
 * @param steps - Millimetres per size step by measurement.
 * @returns The graded sizes.
 */
export function previewGrade(
  chart: Pick<WorkshopSizeChart, "sizes" | "sizeOrder" | "baseSize" | "edited">,
  steps: Partial<Record<MeasurementField, number>>,
): ChartSizes {
  return gradeChart({ ...chart, steps });
}

/**
 * Copies a record without one key.
 *
 * @param record - The record.
 * @param key - Key to leave out.
 * @returns A new record.
 */
export function without<Value>(record: Readonly<Record<string, Value>>, key: string): Record<string, Value> {
  return Object.fromEntries(Object.entries(record).filter(([name]) => name !== key));
}

/**
 * Border and fill classes of an editable cell: a problem wins over the "edited by hand" mark.
 *
 * @param state - Whether the cell has a problem and whether it was edited by hand.
 * @returns Tailwind classes.
 */
export function cellTone(state: { readonly invalid: boolean; readonly edited: boolean }): string {
  if (state.invalid) return "border-danger";
  return state.edited ? "border-warning bg-accent-soft font-semibold" : "border-line";
}
