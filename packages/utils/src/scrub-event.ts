/** Privacy scrubber for error-tracking events (NFR-05): removes PII and request payloads before anything leaves the app. */

import { maskPhones } from "./phone";

/** The parts of an error event the scrubber touches (structurally compatible with Sentry events). */
export interface ScrubbableEvent {
  /** Who was affected; only the opaque id may remain. */
  user?: object;
  /** HTTP request data; bodies, cookies and headers are removed. */
  request?: object;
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
