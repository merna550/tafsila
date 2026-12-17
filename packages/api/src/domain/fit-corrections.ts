/** Rules of the fitting (FR-WS-21, FR-WS-22, ADR-445): apply deltas to measurements, find the pieces that changed, suggest a stored value. No I/O. */
import {
  FIT_HINT_ORDERS,
  FIT_STEP_MM,
  measurementsSchema,
  type ChangedPiece,
  type CorrectionHint,
  type FitCorrectionInput,
  type MeasurementField,
  type Measurements,
  type PatternResult,
} from "@tafsila/schemas";
import { AppError } from "./errors";

/** A correction reduced to what the maths needs. */
export type Delta = Pick<FitCorrectionInput, "measurementKey" | "deltaMm">;

/** Piece outlines are compared to this precision, in mm (below what a cutter can follow). */
const OUTLINE_PRECISION_MM = 0.1;

/**
 * Adds the deltas to the measurements. A delta of zero (or no deltas) returns the same values.
 *
 * @param base - The measurements the pattern was drawn from, in mm.
 * @param deltas - Signed changes in mm, one per measurement.
 * @returns New measurements; the input is not changed.
 * @throws {AppError} VALIDATION_FAILED when a key is missing on the base (an optional one) or the result leaves the plausible range.
 */
export function applyDeltas(base: Measurements, deltas: readonly Delta[]): Measurements {
  const next: Record<string, number | string | undefined> = { ...base };
  const fields: Record<string, string> = {};
  for (const { measurementKey, deltaMm } of deltas) {
    const current = base[measurementKey as MeasurementField];
    if (current === undefined) {
      fields[measurementKey] = "This measurement has no value to correct";
      continue;
    }
    next[measurementKey] = current + deltaMm;
  }
  const parsed = measurementsSchema.safeParse(next);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) fields[String(issue.path[0] ?? "measurements")] = issue.message;
  }
  if (!parsed.success || Object.keys(fields).length > 0) {
    throw new AppError("VALIDATION_FAILED", { details: { fields } });
  }
  return parsed.data;
}

/**
 * Rounds a length to the screen's step (0.5 cm).
 *
 * @param mm - Length in mm.
 * @returns The nearest multiple of 5 mm.
 */
function toStep(mm: number): number {
  return Math.round(mm / FIT_STEP_MM) * FIT_STEP_MM;
}

/**
 * The outline of a piece as comparable text: both paths rounded to 0.1 mm.
 *
 * @param piece - A piece of a pattern.
 * @returns A string that is equal when the outline is.
 */
function outlineOf(piece: PatternResult["pieces"][number]): string {
  return JSON.stringify([piece.stitchPath, piece.cutPath], (_key, value: unknown) =>
    typeof value === "number" ? Math.round(value / OUTLINE_PRECISION_MM) : value,
  );
}

/**
 * The pieces whose outline differs between two drafts of one design (a piece present in one only counts as changed).
 *
 * @param before - The draft of the current version.
 * @param after - The draft with the corrections.
 * @returns The changed pieces, in the order of the new draft.
 */
export function changedPieces(before: PatternResult, after: PatternResult): ChangedPiece[] {
  const old = new Map(before.pieces.map((piece) => [piece.id, outlineOf(piece)]));
  const changed = after.pieces
    .filter((piece) => old.get(piece.id) !== outlineOf(piece))
    .map(({ id, name }) => ({ id, name }));
  const kept = new Set(after.pieces.map((piece) => piece.id));
  const removed = before.pieces.filter((piece) => !kept.has(piece.id)).map(({ id, name }) => ({ id, name }));
  return [...changed, ...removed];
}

/** The pending or applied corrections of one order, as the hint rule reads them. */
export interface OrderDeltas {
  readonly orderId: string;
  readonly deltas: readonly Delta[];
}

/**
 * The correction of one measurement in each of the orders, when every order has one and they all point the same way.
 *
 * @param orders - The orders to read.
 * @param key - The measurement.
 * @returns The signed deltas in order, or undefined when an order left it alone or the directions differ.
 */
function agreeingDeltas(orders: readonly OrderDeltas[], key: string): number[] | undefined {
  const found = orders.map((order) => order.deltas.find((delta) => delta.measurementKey === key)?.deltaMm);
  const deltas = found.filter((value): value is number => value !== undefined);
  if (deltas.length !== orders.length) return undefined;
  const sign = Math.sign(deltas[0] ?? 0);
  return deltas.every((value) => Math.sign(value) === sign) ? deltas : undefined;
}

/**
 * Finds the measurements that the client's last three corrected orders all moved the same way.
 * Only orders that have any correction count; an order that left the measurement alone breaks the run.
 *
 * @param orders - The client's orders with corrections, newest first.
 * @param current - The client's newest stored measurements, when she has some.
 * @returns One hint per such measurement; none until three orders agree.
 */
export function correctionHints(
  orders: readonly OrderDeltas[],
  current: Measurements | undefined,
): CorrectionHint[] {
  const lastThree = orders.slice(0, FIT_HINT_ORDERS);
  if (lastThree.length < FIT_HINT_ORDERS) return [];
  return (lastThree[0]?.deltas ?? []).flatMap(({ measurementKey }) => {
    const deltasMm = agreeingDeltas(lastThree, measurementKey);
    if (!deltasMm) return [];
    const stored = current?.[measurementKey as MeasurementField];
    const average = deltasMm.reduce((sum, value) => sum + value, 0) / FIT_HINT_ORDERS;
    return [
      {
        measurementKey,
        direction: average < 0 ? "smaller" : "larger",
        deltasMm,
        currentMm: stored ?? null,
        suggestedMm: stored === undefined ? null : stored + toStep(average),
      },
    ];
  });
}
