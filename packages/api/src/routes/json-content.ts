/** Small helper shared by route files: wraps a Zod schema as an OpenAPI JSON content block. */
import type { z } from "@hono/zod-openapi";

/**
 * Wraps a schema as `application/json` content.
 *
 * @param schema - Request or response schema.
 * @param example - A whole-body example; pass it when the schema has an open-ended record, so the generated Postman body does not change between runs.
 * @returns The OpenAPI content object.
 */
export function jsonContent<T extends z.ZodType>(
  schema: T,
  example?: unknown,
): { content: { "application/json": { schema: T; example?: unknown } } } {
  return { content: { "application/json": example === undefined ? { schema } : { schema, example } } };
}
