/** Pure view model of an incoming request: how long ago it came and which tags it shows. No I/O. */
import type { IncomingRequest } from "@tafsila/schemas";

/** Milliseconds in a minute, an hour and a day. */
const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

/** How long ago a request came, as a unit and a count (the text is translated by the caller). */
export type RequestAge =
  { readonly unit: "now" } | { readonly unit: "minutes" | "hours" | "days"; readonly count: number };

/**
 * Says how long ago a request came; under a minute reads "now", a day or more counts days.
 *
 * @param createdAt - ISO time the request came.
 * @param now - The current instant.
 * @returns The age.
 */
export function requestAge(createdAt: string, now: Date): RequestAge {
  const elapsed = Math.max(0, now.getTime() - Date.parse(createdAt));
  if (elapsed < MINUTE_MS) return { unit: "now" };
  if (elapsed < HOUR_MS) return { unit: "minutes", count: Math.floor(elapsed / MINUTE_MS) };
  if (elapsed < DAY_MS) return { unit: "hours", count: Math.floor(elapsed / HOUR_MS) };
  return { unit: "days", count: Math.floor(elapsed / DAY_MS) };
}

/** A tag under a request; the text is translated by the caller. */
export type RequestTag =
  | { readonly kind: "photos"; readonly count: number }
  | { readonly kind: "measurements" }
  | { readonly kind: "neededBy"; readonly date: string };

/**
 * The tags a request shows: only for data that is present (photos sent, measurements sent, needed by).
 *
 * @param request - The request.
 * @returns The tags in display order.
 */
export function requestTags(request: IncomingRequest): RequestTag[] {
  const tags: RequestTag[] = [];
  if (request.photos.length > 0) tags.push({ kind: "photos", count: request.photos.length });
  if (request.measurements && Object.keys(request.measurements).length > 0)
    tags.push({ kind: "measurements" });
  if (request.neededBy) tags.push({ kind: "neededBy", date: request.neededBy });
  return tags;
}
