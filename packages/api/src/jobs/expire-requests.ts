/** The Inngest function `requests.expire`: every night deletes the incoming requests nobody accepted within 30 days, with their photos (ADR-441). */
import type { Inngest } from "inngest";

/** The part of the Inngest step tools this function uses. */
interface StepRunner {
  run(id: string, fn: () => Promise<number>): Promise<unknown>;
}

/** Time of the run (UTC), when Egypt is asleep: 01:00 UTC is 03:00 or 04:00 in Cairo. */
export const EXPIRE_REQUESTS_CRON = "0 1 * * *";

/** No retry storms: the next night repeats a failed run. */
export const EXPIRE_REQUESTS_RETRIES = 1;

/**
 * Defines the function Inngest runs for `requests.expire`.
 *
 * @param client - The Inngest client.
 * @param run - The service that deletes the expired requests (see `expireIncomingRequests`).
 * @returns The Inngest function, to be served by `routes/inngest.ts`.
 */
// eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types -- the Inngest function type has no short name
export function createExpireRequestsFunction(client: Inngest, run: () => Promise<number>) {
  return client.createFunction(
    {
      id: "requests.expire",
      triggers: [{ cron: EXPIRE_REQUESTS_CRON }],
      retries: EXPIRE_REQUESTS_RETRIES,
      concurrency: { limit: 1 },
    },
    async ({ step }: { step: StepRunner }) => {
      await step.run("delete-expired-requests", run);
    },
  );
}
