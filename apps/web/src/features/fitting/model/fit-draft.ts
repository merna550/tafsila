/** Pure helpers of the fitting screen's draft: rows the tailor edits, their step buttons and the body sent to the API. */
import { mmToCm } from "@tafsila/utils";
import {
  FIT_STEP_MM,
  MAX_FIT_DELTA_MM,
  MAX_FIT_NOTE_LENGTH,
  MEASUREMENT_FIELDS,
  type FitCorrection,
  type FitCorrectionsResponse,
  type FitCorrectionInput,
  type MeasurementField,
} from "@tafsila/schemas";

/** One row of the screen: a measurement, its signed change in mm and a note ("" when none). */
export interface DraftRow {
  /** Measurement key. */
  readonly key: MeasurementField;
  /** Signed change in mm; 0 is a row that is not saved yet. */
  readonly deltaMm: number;
  /** Free note. */
  readonly note: string;
}

/**
 * Turns the stored corrections into draft rows.
 *
 * @param corrections - The pending corrections, in mark order.
 * @returns One row each.
 */
export function rowsFromServer(corrections: readonly FitCorrection[]): DraftRow[] {
  return corrections.map((c) => ({
    key: c.measurementKey as MeasurementField,
    deltaMm: c.deltaMm,
    note: c.note ?? "",
  }));
}

/**
 * Builds the corrections to save: rows that change nothing are left out.
 *
 * @param rows - The draft rows.
 * @returns The input list, notes trimmed and cut to the limit.
 */
export function toInputs(rows: readonly DraftRow[]): FitCorrectionInput[] {
  return rows
    .filter((row) => row.deltaMm !== 0)
    .map((row) => {
      const note = row.note.trim().slice(0, MAX_FIT_NOTE_LENGTH);
      return { measurementKey: row.key, deltaMm: row.deltaMm, note: note === "" ? null : note };
    });
}

/**
 * Makes a text that is equal for two lists that mean the same corrections.
 *
 * @param inputs - A list of corrections.
 * @returns The signature.
 */
export function signature(inputs: readonly FitCorrectionInput[]): string {
  return JSON.stringify(inputs.map((c) => [c.measurementKey, c.deltaMm, c.note ?? null]));
}

/**
 * Moves a row by one 0.5 cm step, never past the 20 cm limit.
 *
 * @param row - The row.
 * @param direction - 1 for plus, -1 for minus.
 * @returns The changed row.
 */
export function stepRow(row: DraftRow, direction: 1 | -1): DraftRow {
  const next = row.deltaMm + direction * FIT_STEP_MM;
  return { ...row, deltaMm: Math.max(-MAX_FIT_DELTA_MM, Math.min(MAX_FIT_DELTA_MM, next)) };
}

/**
 * Lists the measurements a new row can still be added for.
 *
 * @param rows - The rows already on the screen.
 * @returns The keys not used yet, in the contract's order.
 */
export function freeKeys(rows: readonly DraftRow[]): MeasurementField[] {
  const used = new Set(rows.map((row) => row.key));
  return MEASUREMENT_FIELDS.filter((key) => !used.has(key));
}

/**
 * Writes a signed change in centimetres with one decimal and a real minus sign.
 *
 * @param mm - The change in mm.
 * @returns For example `+1.5`, `−2.0` or `0.0`.
 */
export function signedCm(mm: number): string {
  const text = cmText(Math.abs(mm));
  if (mm > 0) return `+${text}`;
  return mm < 0 ? `\u2212${text}` : text;
}

/**
 * Writes millimetres as centimetres with one decimal.
 *
 * @param mm - Length in mm.
 * @returns For example `7.4`.
 */
export function cmText(mm: number): string {
  return mmToCm(mm).toFixed(1);
}

/** What the screen needs from the server's answer besides the rows. */
export interface FitView {
  /** Version number named by the apply button. */
  readonly nextVersionNo: number;
  /** Version number of the pattern in use, null without a pattern. */
  readonly currentVersionNo: number | null;
  /** Measurements of that version in mm. */
  readonly baseMm: Readonly<Record<string, number>>;
  /** True when the apply button may be pressed. */
  readonly canApply: boolean;
  /** True when the order has no linked pattern. */
  readonly noPattern: boolean;
}

/**
 * Says whether the corrections can be applied: a linked pattern, a real change and a result the engine would accept.
 *
 * @param server - The corrections response.
 * @param rows - The rows on the screen.
 * @returns True when apply may be pressed.
 */
function canApply(server: FitCorrectionsResponse, rows: readonly DraftRow[]): boolean {
  return server.pattern !== null && toInputs(rows).length > 0 && server.preview?.status !== "invalid";
}

/**
 * Reads the pattern and preview of the answer into the values the screen shows.
 *
 * @param server - The corrections response.
 * @param rows - The rows on the screen.
 * @returns The view values.
 */
export function fitView(server: FitCorrectionsResponse, rows: readonly DraftRow[]): FitView {
  const { pattern, preview } = server;
  const current = pattern?.versionNo ?? null;
  return {
    nextVersionNo: preview?.nextVersionNo ?? (current ?? 0) + 1,
    currentVersionNo: current,
    baseMm: pattern?.measurementsMm ?? {},
    canApply: canApply(server, rows),
    noPattern: pattern === null,
  };
}
