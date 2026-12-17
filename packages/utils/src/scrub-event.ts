/** Privacy scrubber for error-tracking events (NFR-05): removes PII and request payloads before anything leaves the app. */

import { maskPhones } from "./phone";

/** The parts of an error event the scrubber touches (structurally compatible with Sentry events). */
export interface ScrubbableEvent {
  /** Who was affected; only the opaque id may remain. */
  user?: object;
  /** HTTP request data; bodies, cookies and headers are removed. */
  request?: object;
  /** Navigation and fetch breadcrumbs, whose data holds urls. */
  breadcrumbs?: unknown;
  /** Transaction name, usually the path. */
  transaction?: string;
  /** Tags, which may hold urls. */
  tags?: unknown;
  /** Contexts, which may hold urls. */
  contexts?: unknown;
  /** Extra data. */
  extra?: unknown;
}

/** How deep a nested value is searched for approval tokens. */
const MASK_DEPTH = 6;

/**
 * Masks approval tokens in every string of a nested value (breadcrumb data, tags, contexts).
 *
 * @param value - Any JSON-like value.
 * @param depth - Levels left to search.
 * @returns The same shape with the tokens replaced.
 */
function maskDeep(value: unknown, depth = MASK_DEPTH): unknown {
  if (typeof value === "string") return maskApprovalTokens(value);
  if (depth === 0 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => maskDeep(item, depth - 1));
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, maskDeep(item, depth - 1)]));
}

/** Capability tokens in a URL: `/a/<token>` (the client's page) and `/approvals/<token>` (the API). They are credentials, so they never leave the app. */
const APPROVAL_PATH = /\/(a|approvals)\/[A-Za-z0-9_-]{16,}/g;

/**
 * Hides the token of an approval link in a URL.
 *
 * @param url - A URL or path.
 * @returns The same text with the token replaced by `[token]`.
 * @example
 * maskApprovalTokens("/api/public/approvals/abcdefghijklmnopqrstuv/approve"); // "/api/public/approvals/[token]/approve"
 */
export function maskApprovalTokens(url: string): string {
  return url.replace(APPROVAL_PATH, "/$1/[token]");
}

/**
 * Keeps only the opaque user id and drops the request body, cookies, headers and query string;
 * anything shaped like an Egyptian mobile number or an approval token in the kept URL is masked.
 *
 * @param event - Error event about to be sent.
 * @returns The same event, scrubbed.
 * @example
 * scrubEvent({ user: { id: "u1", email: "a@b.c" } }).user; // { id: "u1" }
 */
export function scrubEvent<T extends ScrubbableEvent>(event: T): T {
  if (event.user) {
    const { id } = event.user as { id?: unknown };
    event.user = id === undefined ? undefined : { id };
  }
  if (event.request) {
    const { url, method } = event.request as { url?: unknown; method?: unknown };
    event.request = { url: typeof url === "string" ? maskApprovalTokens(maskPhones(url)) : url, method };
  }
  if (event.breadcrumbs !== undefined) event.breadcrumbs = maskDeep(event.breadcrumbs);
  if (event.tags !== undefined) event.tags = maskDeep(event.tags);
  if (event.contexts !== undefined) event.contexts = maskDeep(event.contexts);
  if (event.extra !== undefined) event.extra = maskDeep(event.extra);
  if (typeof event.transaction === "string") event.transaction = maskApprovalTokens(event.transaction);
  return event;
}

/** Sentry SDK options that turn off automatic collection of user info, cookies, headers, bodies and query strings. */
export const SENTRY_PRIVACY_OPTIONS = {
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [] as never[],
    urlQueryParams: false,
  },
  beforeSend: scrubEvent,
};
