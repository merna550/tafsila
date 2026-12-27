import { describe, expect, it } from "vitest";
import { runCountUp, type FrameClock } from "./use-count-up";

/**
 * A fake frame clock that keeps the pending callbacks so a test can run them at chosen times.
 *
 * @param reducedMotion - The reduced-motion flag.
 * @returns The clock and its helpers.
 */
function fakeClock(reducedMotion: boolean): { clock: FrameClock; pending: Map<number, (t: number) => void> } {
  const pending = new Map<number, (t: number) => void>();
  let next = 1;
  const clock: FrameClock = {
    request: (callback) => {
      pending.set(next, callback);
      return next++;
    },
    cancel: (id) => {
      pending.delete(id);
    },
    reducedMotion,
  };
  return { clock, pending };
}

/**
 * Runs the pending callbacks once at a fake time.
 *
 * @param pending - The clock's pending map.
 * @param time - Frame time in milliseconds.
 */
function flush(pending: Map<number, (t: number) => void>, time: number): void {
  const callbacks = [...pending.values()];
  pending.clear();
  callbacks.forEach((callback) => callback(time));
}

describe("runCountUp", () => {
  it("counts from 0 to the target in 600 ms, never going down", () => {
    const { clock, pending } = fakeClock(false);
    const seen: number[] = [];
    runCountUp(100, (value) => seen.push(value), clock);
    for (const time of [0, 100, 200, 300, 450, 600]) flush(pending, time);
    expect(seen[0]).toBe(0);
    expect(seen.at(-1)).toBe(100);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(pending.size).toBe(0);
  });

  it("is not finished before 600 ms", () => {
    const { clock, pending } = fakeClock(false);
    const seen: number[] = [];
    runCountUp(100, (value) => seen.push(value), clock);
    flush(pending, 0);
    flush(pending, 300);
    expect(seen.at(-1)).toBeLessThan(100);
    expect(pending.size).toBe(1);
  });

  it("reports the target at once and schedules nothing with reduced motion", () => {
    const { clock, pending } = fakeClock(true);
    const seen: number[] = [];
    runCountUp(100, (value) => seen.push(value), clock);
    expect(seen).toEqual([100]);
    expect(pending.size).toBe(0);
  });

  it("cancels the pending frame when stopped", () => {
    const { clock, pending } = fakeClock(false);
    const stop = runCountUp(100, () => undefined, clock);
    expect(pending.size).toBe(1);
    stop();
    expect(pending.size).toBe(0);
  });
});
