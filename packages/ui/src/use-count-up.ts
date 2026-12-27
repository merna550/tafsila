"use client";
/** useCountUp: a number that counts from zero to its target once, for stat tiles. */
import { useEffect, useState } from "react";

/** Length of the count, in milliseconds (board: 600 ms). */
export const COUNT_UP_MS = 600;

/** The browser functions the count needs; replaced in tests. */
export interface FrameClock {
  /** Asks for a callback before the next paint. */
  readonly request: (callback: (time: number) => void) => number;
  /** Cancels a requested callback. */
  readonly cancel: (id: number) => void;
  /** True when the person asked the system for less motion. */
  readonly reducedMotion: boolean;
}

/** Exponent of the ease-out curve. */
const CUBIC = 3;

/**
 * Eases fast at the start and slow at the end (close to the board's curve).
 *
 * @param progress - Linear progress from 0 to 1.
 * @returns Eased progress from 0 to 1.
 */
const easeOutCubic = (progress: number): number => 1 - (1 - progress) ** CUBIC;

/**
 * Counts from 0 to `target`, reporting each step; with reduced motion it reports the target once and schedules nothing.
 *
 * @param target - The final number.
 * @param onValue - Receives each number to show.
 * @param clock - Frame functions and the reduced-motion flag.
 * @returns A function that stops the count.
 */
export function runCountUp(target: number, onValue: (value: number) => void, clock: FrameClock): () => void {
  if (clock.reducedMotion) {
    onValue(target);
    return () => undefined;
  }
  let frame = 0;
  let start: number | undefined;
  /**
   * Draws one frame and asks for the next until the time is up.
   *
   * @param now - Frame time in milliseconds.
   */
  const tick = (now: number): void => {
    start ??= now;
    const progress = Math.min((now - start) / COUNT_UP_MS, 1);
    onValue(Math.round(target * easeOutCubic(progress)));
    if (progress < 1) frame = clock.request(tick);
  };
  onValue(0);
  frame = clock.request(tick);
  return () => clock.cancel(frame);
}

/**
 * Counts from 0 to `target` after mount. The first render (server and client) returns the target itself, so hydration matches; the count starts in an effect.
 *
 * @param target - The final number.
 * @returns The number to show now.
 * @example
 * const shown = useCountUp(1250);
 */
export function useCountUp(target: number): number {
  const [value, setValue] = useState(target);
  useEffect(
    () =>
      runCountUp(target, setValue, {
        request: (callback) => requestAnimationFrame(callback),
        cancel: (id) => cancelAnimationFrame(id),
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      }),
    [target],
  );
  return value;
}
