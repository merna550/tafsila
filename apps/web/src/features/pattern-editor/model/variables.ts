/** The measurements of a version as rows of the variables list. */
import { MEASUREMENT_FIELDS, type MeasurementField } from "@tafsila/schemas";

/** One measurement. */
export interface VariableRow {
  /** Its name in the contract. */
  readonly field: MeasurementField;
  /** Its value in mm. */
  readonly mm: number;
}

/**
 * Lists the measurements that have a number, in the order of the measurement form.
 *
 * @param measurements - The stored measurements of the version.
 * @returns The rows.
 */
export function variableRows(measurements: Readonly<Record<string, unknown>>): VariableRow[] {
  return MEASUREMENT_FIELDS.flatMap((field) => {
    const mm = measurements[field];
    return typeof mm === "number" ? [{ field, mm }] : [];
  });
}
