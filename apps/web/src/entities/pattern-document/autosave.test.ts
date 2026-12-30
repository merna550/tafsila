import fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, clientApiError } from "@/shared/api";
import { AUTOSAVE_MAX_WAIT_MS, createAutosave, type AutosaveState } from "./autosave";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/**
 * An error the server answered.
 *
 * @param status - HTTP status.
 * @param code - Error code.
 * @param retryAfterSeconds - Wait the server asked for.
 * @returns The error.
 */
function refusal(status: number, code: string, retryAfterSeconds?: number): ApiError {
  const kind = ({ 401: "unauthenticated", 429: "rate-limited" } as const)[status] ?? "unknown";
  return new ApiError({ code, kind, status, messageAr: "", messageEn: "", retryAfterSeconds });
}

/**
 * A controller whose requests the test answers by hand.
 *
 * @returns The controller, what was sent and the states.
 */
function setup() {
  const states: AutosaveState[] = [];
  const sent: string[] = [];
  const answers: { ok: () => void; fail: (error: unknown) => void }[] = [];
  const autosave = createAutosave<string>({
    save: (document) =>
      new Promise((resolve, reject) => {
        sent.push(document);
        answers.push({ ok: resolve, fail: reject });
      }),
    onState: (state) => states.push(state),
  });
  return {
    autosave,
    sent,
    states,
    last: () => states.at(-1),
    ok: async () => {
      answers.at(-1)!.ok();
      await vi.advanceTimersByTimeAsync(0);
    },
    fail: async (error: unknown) => {
      answers.at(-1)!.fail(error);
      await vi.advanceTimersByTimeAsync(0);
    },
  };
}

/**
 * Lets time pass.
 *
 * @param ms - How long.
 * @returns When done.
 */
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("when autosave sends", () => {
  it("sends ten quick edits once, two seconds after the last", async () => {
    const t = setup();
    for (let n = 1; n <= 10; n += 1) {
      t.autosave.change(`v${n}`);
      await pass(100);
    }
    expect(t.states).toEqual([{ status: "pending" }]);
    await pass(1_899);
    expect(t.sent).toEqual([]);
    await pass(1);
    expect(t.sent).toEqual(["v10"]);
    expect(t.last()).toEqual({ status: "saving" });
    await t.ok();
    expect(t.last()).toEqual({ status: "saved" });
  });

  it("does not wait longer than 15 seconds while edits go on", async () => {
    const times: number[] = [];
    const start = Date.now();
    const autosave = createAutosave<number>({
      save: () => {
        times.push(Date.now() - start);
        return Promise.resolve();
      },
      onState: () => undefined,
    });
    for (let n = 0; n < 60; n += 1) {
      autosave.change(n);
      await pass(1_000);
    }
    expect(times.length).toBeGreaterThanOrEqual(3);
    times.forEach((time, i) => {
      expect(time - (times[i - 1] ?? 0)).toBeLessThanOrEqual(AUTOSAVE_MAX_WAIT_MS + 1_000);
    });
  });

  it("keeps edits made during a save for one more save with the newest", async () => {
    const t = setup();
    t.autosave.change("a");
    await pass(2_000);
    t.autosave.change("b");
    t.autosave.change("c");
    await pass(10_000);
    expect(t.sent).toEqual(["a"]);
    await t.ok();
    expect(t.last()).toEqual({ status: "pending" });
    await pass(2_000);
    await t.ok();
    expect(t.sent).toEqual(["a", "c"]);
    expect(t.last()).toEqual({ status: "saved" });
  });
});

describe("when a save fails", () => {
  it("sends the same document again before the newer one, at growing waits", async () => {
    const t = setup();
    t.autosave.change("a");
    await pass(2_000);
    for (const wait of [2_000, 4_000, 8_000, 30_000, 30_000]) {
      const { length } = t.sent;
      await t.fail(clientApiError("network"));
      expect(t.last()).toEqual({ status: "retrying", code: "NETWORK_ERROR" });
      t.autosave.change("b");
      await pass(wait - 1);
      expect(t.sent).toHaveLength(length);
      await pass(1);
      expect(t.sent).toEqual(Array<string>(length + 1).fill("a"));
    }
    await t.ok();
    await pass(2_000);
    expect(t.sent.at(-1)).toBe("b");
  });

  it("waits as long as the server asks", async () => {
    const t = setup();
    t.autosave.change("a");
    await pass(2_000);
    await t.fail(refusal(429, "RATE_LIMITED", 20));
    await pass(19_999);
    expect(t.sent).toEqual(["a"]);
    await pass(1);
    expect(t.sent).toEqual(["a", "a"]);
  });

  it("stops at a conflict until it is reset", async () => {
    const t = setup();
    t.autosave.change("a");
    await pass(2_000);
    t.autosave.change("b");
    await t.fail(refusal(409, "PATTERN_DOCUMENT_CONFLICT"));
    t.autosave.change("c");
    await pass(60_000);
    expect(await t.autosave.flush()).toBe(false);
    expect(t.sent).toEqual(["a"]);
    expect(t.last()).toEqual({ status: "conflict" });
    t.autosave.reset();
    expect(t.last()).toEqual({ status: "saved" });
    t.autosave.change("d");
    await pass(2_000);
    expect(t.sent).toEqual(["a", "d"]);
  });

  it("waits for the next edit after a refusal, or sends the newer document it already has", async () => {
    const t = setup();
    t.autosave.change("broken");
    await pass(2_000);
    await t.fail(refusal(422, "PATTERN_DOCUMENT_INVALID"));
    expect(t.last()).toMatchObject({ status: "failed", error: { code: "PATTERN_DOCUMENT_INVALID" } });
    await pass(60_000);
    expect(t.sent).toEqual(["broken"]);
    t.autosave.change("still broken");
    await pass(2_000);
    t.autosave.change("good");
    await t.fail(refusal(422, "PATTERN_DOCUMENT_INVALID"));
    await pass(2_000);
    await t.ok();
    expect(t.sent).toEqual(["broken", "still broken", "good"]);
    expect(t.last()).toEqual({ status: "saved" });
  });

  it("keeps the unanswered document first when the session ended in between", async () => {
    const t = setup();
    t.autosave.change("a");
    await pass(2_000);
    await t.fail(clientApiError("timeout"));
    t.autosave.change("b");
    await pass(2_000);
    await t.fail(refusal(401, "UNAUTHENTICATED"));
    expect(t.last()).toMatchObject({ status: "failed", error: { code: "UNAUTHENTICATED" } });
    const done = t.autosave.flush();
    await t.ok();
    await t.ok();
    expect(await done).toBe(true);
    expect(t.sent).toEqual(["a", "a", "a", "b"]);
  });

  it("tries every 30 seconds after the session ended, in case the user signs in elsewhere", async () => {
    const t = setup();
    t.autosave.change("a");
    await pass(2_000);
    await t.fail(refusal(401, "UNAUTHENTICATED"));
    await pass(29_999);
    expect(t.sent).toEqual(["a"]);
    await pass(1);
    await t.ok();
    expect(t.sent).toEqual(["a", "a"]);
    expect(t.last()).toEqual({ status: "saved" });
  });

  it("reports a failure that is not an API error", async () => {
    const t = setup();
    t.autosave.change("a");
    await pass(2_000);
    await t.fail(new Error("bug"));
    expect(t.last()).toMatchObject({ status: "failed", error: { code: "UNKNOWN_ERROR" } });
  });
});

describe("flush, reset and dispose", () => {
  it("flush waits for the running save and then sends the newest", async () => {
    const t = setup();
    expect(await t.autosave.flush()).toBe(true);
    t.autosave.change("a");
    await pass(2_000);
    t.autosave.change("b");
    let result: boolean | undefined;
    void t.autosave.flush().then((saved) => (result = saved));
    await pass(5_000);
    expect(t.sent).toEqual(["a"]);
    await t.ok();
    expect([t.sent, result]).toEqual([["a", "b"], undefined]);
    await t.ok();
    expect(result).toBe(true);
    expect(t.sent).toEqual(["a", "b"]);
  });

  it("flush answers false when the server is not reached", async () => {
    const t = setup();
    t.autosave.change("a");
    const done = t.autosave.flush();
    await t.fail(clientApiError("network"));
    expect(await done).toBe(false);
  });

  it("ignores the answer of a request from before a reset, and is silent after dispose", async () => {
    const t = setup();
    t.autosave.change("a");
    await pass(2_000);
    t.autosave.reset();
    await t.fail(refusal(409, "PATTERN_DOCUMENT_CONFLICT"));
    expect(t.last()).toEqual({ status: "saved" });
    t.autosave.change("b");
    const { length } = t.states;
    t.autosave.dispose();
    t.autosave.change("c");
    await pass(60_000);
    expect(t.sent).toEqual(["a"]);
    expect(t.states).toHaveLength(length);
  });
});

describe("against a server that loses requests and answers", () => {
  it("never conflicts, never runs two saves, and ends on the newest document", async () => {
    const event = fc.record({
      wait: fc.integer({ min: 0, max: 5_000 }),
      fate: fc.constantFrom("ok", "lost request", "lost answer"),
    });
    await fc.assert(
      fc.asyncProperty(fc.array(event, { minLength: 1, maxLength: 30 }), async (events) => {
        const server = { document: -1, revision: 1 };
        let base = 1;
        let running = 0;
        let fate: string = "ok";
        const states: AutosaveState[] = [];
        const autosave = createAutosave<number>({
          onState: (state) => {
            states.push(state);
            if (state.status === "saved") expect(server.document).toBe(newest);
          },
          save: async (document) => {
            running += 1;
            expect(running).toBe(1);
            const mine = fate;
            await new Promise((resolve) => setTimeout(resolve, 700));
            running -= 1;
            if (mine === "lost request") throw clientApiError("network");
            if (base !== server.revision && server.document !== document)
              throw refusal(409, "PATTERN_DOCUMENT_CONFLICT");
            if (server.document !== document) {
              server.document = document;
              server.revision += 1;
            }
            if (mine === "lost answer") throw clientApiError("timeout");
            base = server.revision;
          },
        });
        let newest = -1;
        for (const [n, step] of events.entries()) {
          ({ fate } = step);
          newest = n;
          autosave.change(n);
          await pass(step.wait);
        }
        fate = "ok";
        await pass(120_000);
        expect(server.document).toBe(newest);
        expect(states.at(-1)).toEqual({ status: "saved" });
      }),
      { numRuns: 100 },
    );
  });
});
