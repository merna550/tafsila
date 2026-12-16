/** Rewrites a database driver error so logs and Sentry never hold the values bound to the query (names, phones, notes, token hashes). */

/**
 * Reads the SQLSTATE of a driver error (on the error or on its cause).
 *
 * @param error - Thrown value.
 * @returns The five-character code, or undefined.
 */
export function sqlState(error: unknown): string | undefined {
  const own = (error as { code?: unknown }).code;
  const code = typeof own === "string" ? own : (error as { cause?: { code?: unknown } }).cause?.code;
  return typeof code === "string" ? code : undefined;
}

/**
 * Reads the text of a thrown value and its cause.
 *
 * @param error - Thrown value.
 * @returns The messages joined.
 */
export function messageOf(error: unknown): string {
  const own = (error as { message?: unknown }).message;
  const cause = (error as { cause?: { message?: unknown } }).cause?.message;
  return `${typeof own === "string" ? own : ""}${typeof cause === "string" ? cause : ""}`;
}

/**
 * Builds an error with a fixed message and only the SQLSTATE as its cause: the driver message repeats the bound parameters.
 *
 * @param message - What failed, without any value.
 * @param error - The driver error.
 * @returns The error to throw.
 */
export function safeDbError(message: string, error: unknown): Error {
  return new Error(message, { cause: { code: sqlState(error) } });
}
