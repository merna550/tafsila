/** Grading: fills a size chart from one base size with a step per measurement (FR-WS-15). Pure, no dependencies. */

/** One size: measurement name to millimetres (other keys, such as `unit`, are carried over untouched). */
export type GradeRow = Readonly<Record<string, unknown>>;

/** What `gradeChart` needs. */
export interface GradeInput<Row extends GradeRow> {
  /** Size label to its measurements. */
  readonly sizes: Readonly<Record<string, Row>>;
  /** Size labels in reading order. */
  readonly sizeOrder: readonly string[];
  /** The size every other one is graded from; it never changes. */
  readonly baseSize: string;
  /** Cells changed by hand, size label to measurement names; grading never overwrites them. */
  readonly edited: Readonly<Record<string, readonly string[]>>;
  /** Millimetres added per size step, by measurement name. A measurement without a step keeps its values. */
  readonly steps: Readonly<Record<string, number | undefined>>;
}

/**
 * Grades a chart: the size k places from the base gets `base + k * step`, rounded to whole millimetres.
 * The base size, hand-edited cells and measurements without a step stay as they are.
 *
 * @param input - The chart, its order, the base size, the edited cells and the steps.
 * @returns A new chart with the same sizes.
 * @example
 * // base M bust 960, step 40 over S, M, L: S 920, M 960, L 1000
 */
export function gradeChart<Row extends GradeRow>(input: GradeInput<Row>): Record<string, Row> {
  const { sizes, sizeOrder, baseSize, edited, steps } = input;
  const base = sizes[baseSize];
  const baseIndex = sizeOrder.indexOf(baseSize);
  const result: Record<string, Row> = {};
  for (const [size, row] of Object.entries(sizes)) {
    const distance = sizeOrder.indexOf(size) - baseIndex;
    if (size === baseSize || base === undefined || baseIndex === -1) {
      result[size] = row;
      continue;
    }
    const next: Record<string, unknown> = { ...row };
    for (const [field, step] of Object.entries(steps)) {
      const from = base[field];
      if (step === undefined || typeof from !== "number" || edited[size]?.includes(field)) continue;
      next[field] = Math.round(from + distance * step);
    }
    result[size] = next as Row;
  }
  return result;
}
