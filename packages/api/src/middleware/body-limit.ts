/** Refuses a request body above a size before it is parsed (the document of a pattern, ADR-549). */
import { bodyLimit as honoBodyLimit } from "hono/body-limit";
import type { MiddlewareHandler } from "hono";
import { AppError, type ErrorCode } from "../domain/errors";

/**
 * Creates the limit; it counts bytes when the request does not say its length.
 *
 * @param maxBytes - Largest body accepted.
 * @param code - Catalogue code of the refusal (status 413).
 * @returns Middleware that throws the error for a larger body.
 */
export function bodyLimit(maxBytes: number, code: ErrorCode): MiddlewareHandler {
  return honoBodyLimit({
    maxSize: maxBytes,
    onError: () => {
      throw new AppError(code);
    },
  });
}
