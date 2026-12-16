/** Per-user rate limit (NFR-04): an in-memory token bucket. It is per server instance, a guard against loops and double clicks, not a quota (the daily cap is the quota). */
import type { Context, MiddlewareHandler } from "hono";
import { AppError } from "../domain/errors";
import type { AuthedEnv } from "./auth";

/** Milliseconds in a second. */
const MS_PER_SECOND = 1000;

/** Options of the limiter. */
export interface RateLimitOptions {
  /** Requests allowed per window (also the burst size). */
  readonly limit: number;
  /** Window length in ms; tokens refill evenly across it. */
  readonly windowMs: number;
  /** Time source in ms (a fake in tests). */
  readonly now?: () => number;
  /** Counts only the requests this returns true for (a route that is free of AI cost unless asked, issue #346). */
  readonly when?: (c: Context<AuthedEnv>) => boolean;
}

/** Tokens left and when they were last counted, per user. */
interface Bucket {
  tokens: number;
  at: number;
}

/** Most buckets kept before full (idle) ones are dropped, so a flood of addresses cannot grow the map forever. */
const MAX_BUCKETS = 10_000;

/**
 * Creates a token bucket per key; `take` throws RATE_LIMITED (with Retry-After) when the key's bucket is empty.
 *
 * @param options - Limit, window and clock.
 * @returns The function that counts one request for a key.
 */
function createBuckets(options: Pick<RateLimitOptions, "limit" | "windowMs" | "now">): (key: string) => void {
  const now = options.now ?? (() => Date.now());
  const refillPerMs = options.limit / options.windowMs;
  const buckets = new Map<string, Bucket>();
  return (key) => {
    const at = now();
    if (buckets.size > MAX_BUCKETS) {
      for (const [k, b] of buckets)
        if (b.tokens + (at - b.at) * refillPerMs >= options.limit) buckets.delete(k);
    }
    const bucket = buckets.get(key) ?? { tokens: options.limit, at };
    bucket.tokens = Math.min(options.limit, bucket.tokens + (at - bucket.at) * refillPerMs);
    bucket.at = at;
    buckets.set(key, bucket);
    if (bucket.tokens < 1) {
      const retryAfterSeconds = Math.max(1, Math.ceil((1 - bucket.tokens) / refillPerMs / MS_PER_SECOND));
      throw new AppError("RATE_LIMITED", { details: { retryAfterSeconds } });
    }
    bucket.tokens -= 1;
  };
}

/**
 * Creates a limiter for routes behind `requireAuth`; each user has their own bucket.
 *
 * @param options - Limit, window and clock.
 * @returns Middleware that throws RATE_LIMITED (with Retry-After) when the user's bucket is empty.
 */
export function rateLimit(options: RateLimitOptions): MiddlewareHandler<AuthedEnv> {
  const take = createBuckets(options);
  return async (c, next) => {
    if (options.when && !options.when(c)) return next();
    take(c.get("auth").userId);
    await next();
  };
}

/**
 * Creates a limiter for routes without an account (NFR-04); each client address has its own bucket. The address is
 * `x-real-ip` (set by the platform), else the LAST `x-forwarded-for` entry (the hop our own proxy appended; the first entry
 * can be forged by the caller), or one shared bucket when there is none. A CDN limit is the real guarantee in production.
 *
 * @param options - Limit, window and clock.
 * @returns Middleware that throws RATE_LIMITED when the caller's bucket is empty.
 */
export function ipRateLimit(
  options: Pick<RateLimitOptions, "limit" | "windowMs" | "now">,
): MiddlewareHandler {
  const take = createBuckets(options);
  return async (c, next) => {
    const forwarded = c.req.header("x-forwarded-for")?.split(",").at(-1)?.trim();
    take(c.req.header("x-real-ip")?.trim() || forwarded || "unknown");
    await next();
  };
}
