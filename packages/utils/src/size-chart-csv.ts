/** Reads and writes a size chart as CSV (`measurement,S,M,...`, centimetres), shared by the API and the web app. The measurement names are passed in, so this file knows nothing about schemas. */
import { parseCsvRows, toCsvLine } from "./csv";
import { formatCm, parseCm, type CmParseError } from "./units";

/** First header cell of the file. */
export const CSV_KEY_HEADER = "measurement";

/** Why part of a file cannot be used. */
export type CsvProblem =
  | { readonly kind: "empty" }
  | { readonly kind: "header" }
  | { readonly kind: "noSizes" }
  | { readonly kind: "duplicateSize"; readonly size: string }
  | { readonly kind: "unknownRow"; readonly line: number; readonly key: string }
  | { readonly kind: "duplicateRow"; readonly line: number; readonly key: string }
  | { readonly kind: "missingRow"; readonly field: string }
  | {
      readonly kind: "cell";
      readonly line: number;
      readonly size: string;
      readonly field: string;
      readonly error: CmParseError | "required";
    };

/** Values in millimetres: size label to measurement name to value. */
export type ChartValues = Record<string, Record<string, number>>;

/** The measurement names a file may hold. */
export interface CsvFields {
  /** Every row a file must have (or may have, when also in `optional`), in writing order. */
  readonly fields: readonly string[];
  /** Rows that may be missing or empty. */
  readonly optional: readonly string[];
}

/** What reading a file gives. */
export interface ChartCsvRead {
  /** Size labels found in the header, in file order. */
  readonly sizes: readonly string[];
  /** Values per size (complete only when `problems` is empty). */
  readonly values: ChartValues;
  /** Everything that must be fixed, in file order. */
  readonly problems: readonly CsvProblem[];
}

/**
 * Writes a chart as CSV (one row per measurement, one column per size, centimetres).
 *
 * @param chart - Size label to measurement name to millimetres.
 * @param sizeOrder - Size labels in reading order (the columns).
 * @param fields - Measurement names in writing order (the rows).
 * @returns The file text with `\r\n` line breaks (no byte order mark: add it with `withBom`).
 */
export function writeChartCsv(
  chart: Readonly<Record<string, Readonly<Record<string, unknown>>>>,
  sizeOrder: readonly string[],
  fields: readonly string[],
): string {
  const lines = [toCsvLine([CSV_KEY_HEADER, ...sizeOrder])];
  for (const field of fields) {
    const cells = sizeOrder.map((size) => {
      const mm = chart[size]?.[field];
      return typeof mm === "number" ? formatCm(mm) : "";
    });
    lines.push(toCsvLine([field, ...cells]));
  }
  return `${lines.join("\r\n")}\r\n`;
}

/**
 * Reads the header: the key cell and the size labels.
 *
 * @param header - Cells of the first row.
 * @returns Size labels and the problems of the header.
 */
function readHeader(header: readonly string[]): { sizes: string[]; problems: CsvProblem[] } {
  const problems: CsvProblem[] = [];
  if ((header[0] ?? "").trim().toLowerCase() !== CSV_KEY_HEADER) problems.push({ kind: "header" });
  const sizes: string[] = [];
  for (const raw of header.slice(1)) {
    const size = raw.trim();
    if (size === "") continue;
    if (sizes.includes(size)) problems.push({ kind: "duplicateSize", size });
    else sizes.push(size);
  }
  if (sizes.length === 0) problems.push({ kind: "noSizes" });
  return { sizes, problems };
}

/** Where a measurement row is and what it is about. */
interface RowContext {
  /** Cells of the row. */
  readonly row: readonly string[];
  /** 1-based file line number. */
  readonly line: number;
  /** Measurement the row is about. */
  readonly field: string;
  /** Size labels from the header. */
  readonly sizes: readonly string[];
  /** Whether the row may be empty. */
  readonly optional: boolean;
}

/** What reading collects (changed in place). */
interface Collected {
  /** Values per size. */
  readonly values: ChartValues;
  /** Problems found so far. */
  readonly problems: CsvProblem[];
}

/**
 * Reads the cells of one measurement row.
 *
 * @param context - The row, its line, its measurement and the sizes.
 * @param collected - Values and problems collected so far (changed in place).
 */
function readRowCells(context: RowContext, collected: Collected): void {
  const { row, line, field, sizes, optional } = context;
  sizes.forEach((size, column) => {
    const parsed = parseCm(row[column + 1] ?? "");
    if (parsed.kind === "value") (collected.values[size] as Record<string, number>)[field] = parsed.mm;
    else if (parsed.kind === "error")
      collected.problems.push({ kind: "cell", line, size, field, error: parsed.error });
    else if (!optional) collected.problems.push({ kind: "cell", line, size, field, error: "required" });
  });
}

/**
 * Reads the body rows into values and problems.
 *
 * @param rows - All rows including the header.
 * @param lines - 1-based file line number of each row.
 * @param sizes - Size labels from the header.
 * @param names - The measurement names the file may hold.
 * @returns Values and problems.
 */
function readBody(
  rows: readonly string[][],
  lines: readonly number[],
  sizes: readonly string[],
  names: CsvFields,
): Collected {
  const collected: Collected = {
    values: Object.fromEntries(sizes.map((size) => [size, {}])),
    problems: [],
  };
  const seen = new Set<string>();
  for (let index = 1; index < rows.length; index += 1) {
    const row = rows[index] as string[];
    const line = lines[index] as number;
    const key = (row[0] ?? "").trim();
    if (!names.fields.includes(key)) collected.problems.push({ kind: "unknownRow", line, key });
    else if (seen.has(key)) collected.problems.push({ kind: "duplicateRow", line, key });
    else {
      seen.add(key);
      readRowCells({ row, line, field: key, sizes, optional: names.optional.includes(key) }, collected);
    }
  }
  for (const field of names.fields) {
    if (!seen.has(field) && !names.optional.includes(field))
      collected.problems.push({ kind: "missingRow", field });
  }
  return collected;
}

/**
 * Reads a CSV file into values, or lists everything wrong with it. BOM, `;` and Arabic digits are accepted.
 *
 * @param text - File text.
 * @param names - The measurement names the file may hold.
 * @returns Sizes in file order, values in millimetres and the problems (empty when the file is usable).
 */
export function readChartCsv(text: string, names: CsvFields): ChartCsvRead {
  const all = parseCsvRows(text);
  const rows: string[][] = [];
  const lines: number[] = [];
  all.forEach((row, index) => {
    if (row.some((cell) => cell.trim() !== "")) {
      rows.push(row);
      lines.push(index + 1);
    }
  });
  if (rows.length === 0) return { sizes: [], values: {}, problems: [{ kind: "empty" }] };
  const { sizes, problems: headerProblems } = readHeader(rows[0] as string[]);
  const { values, problems: bodyProblems } = readBody(rows, lines, sizes, names);
  return { sizes, values, problems: [...headerProblems, ...bodyProblems] };
}
