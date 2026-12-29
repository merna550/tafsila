/** Real touch input for the browser specs. */
import type { CDPSession } from "@playwright/test";

/** One touch point for the DevTools protocol. */
export interface TouchPoint {
  x: number;
  y: number;
  id: number;
}

/**
 * Sends one touch event with the given fingers through the DevTools protocol (Playwright has no multi-touch API).
 *
 * @param client - One DevTools session for the whole gesture (the browser keeps touch state per session).
 * @param type - Touch phase.
 * @param points - Fingers down after this event.
 */
export async function touch(
  client: CDPSession,
  type: "touchStart" | "touchMove" | "touchEnd",
  points: TouchPoint[],
): Promise<void> {
  await client.send("Input.dispatchTouchEvent", { type, touchPoints: points });
}
