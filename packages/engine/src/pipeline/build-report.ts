/** The validation report built from a list of checks; shared by the generated and the hand-drawn pattern. */
import type { ValidationCheck, ValidationReport } from "@tafsila/schemas";

/**
 * The worst status among checks.
 *
 * @param checks - All checks.
 * @returns `fail`, else `warn`, else `pass`.
 */
function worstStatus(checks: readonly ValidationCheck[]): ValidationReport["status"] {
  if (checks.some((c) => c.status === "fail")) return "fail";
  return checks.some((c) => c.status === "warn") ? "warn" : "pass";
}

/**
 * The report for a list of checks: the status is the worst of them, `pass` when there are none.
 *
 * @param checks - All checks.
 * @returns The report.
 */
export function buildReport(checks: readonly ValidationCheck[]): ValidationReport {
  const status = worstStatus(checks);
  return { status, checks: [...checks] };
}
