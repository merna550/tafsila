/** CSV export and import of the size chart in the admin screen. The codec itself lives in `@tafsila/utils` (the API uses it too); this file adds the engine's rules and the web types. */
import { readChartCsv, sortSizes, writeChartCsv, type CsvProblem as ReadProblem } from "@tafsila/utils";
import type { SizeChart } from "@tafsila/schemas";
import { ALL_FIELDS, isOptionalField } from "@/features/measurements/model";
import { validateChart, type IssueLocale } from "./size-validation";

export { CSV_KEY_HEADER } from "@tafsila/utils";

/** Why part of a file cannot be used: the codec's problems plus the engine's. */
export type CsvProblem =
  ReadProblem | { readonly kind: "engine"; readonly size: string; readonly text: string };

/** Result of reading a file. */
export interface CsvImport {
  /** The chart, present only when the file has no problem. */
  readonly chart?: SizeChart;
  /** Size labels found in the header, in file order. */
  readonly sizes: readonly string[];
  /** Everything that must be fixed, in file order. */
  readonly problems: readonly CsvProblem[];
}

/** The measurement names of a file, as the form shows them. */
const NAMES = { fields: ALL_FIELDS, optional: ALL_FIELDS.filter(isOptionalField) };

/**
 * Writes the chart as CSV (one row per measurement, one column per size, centimetres).
 *
 * @param chart - Chart in millimetres.
 * @returns The file text with `\r\n` line breaks.
 */
export function exportChartCsv(chart: SizeChart): string {
  return writeChartCsv(chart, sortSizes(Object.keys(chart)), ALL_FIELDS);
}

/**
 * Reads a CSV file into a chart, or lists everything wrong with it. The engine's rules are applied too, so the
 * preview shows problems the API would refuse (`SIZE_CHART_INVALID`).
 *
 * @param text - File text.
 * @param locale - Language of the engine messages.
 * @returns The chart or the problems (never both).
 */
export function importChartCsv(text: string, locale: IssueLocale): CsvImport {
  const { sizes, values, problems } = readChartCsv(text, NAMES);
  if (problems.length > 0) return { sizes, problems };
  const chart = Object.fromEntries(sizes.map((size) => [size, { unit: "mm", ...values[size] }])) as SizeChart;
  const report = validateChart(chart, locale);
  if (report.errors.length > 0) {
    return { sizes, problems: report.errors.map((e) => ({ kind: "engine", size: e.size, text: e.text })) };
  }
  return { sizes, problems: [], chart };
}
