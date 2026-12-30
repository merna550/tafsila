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

/**
 * Drags one finger in small steps.
 *
 * @param client - One DevTools session.
 * @param from - Where the finger lands.
 * @param by - How far it goes.
 */
export async function dragFinger(
  client: CDPSession,
  from: Omit<TouchPoint, "id">,
  by: Omit<TouchPoint, "id">,
): Promise<void> {
  const steps = 6;
  await touch(client, "touchStart", [{ ...from, id: 1 }]);
  for (let step = 1; step <= steps; step += 1)
    await touch(client, "touchMove", [
      { x: from.x + (by.x * step) / steps, y: from.y + (by.y * step) / steps, id: 1 },
    ]);
  await touch(client, "touchEnd", []);
}

/** How far each finger is from the middle at first, and how much each step adds, in pixels. */
const SPREAD = { from: 40, by: 15, steps: 6 };

/**
 * Moves two fingers apart around a point.
 *
 * @param client - One DevTools session.
 * @param middle - The point between them.
 */
export async function spreadFingers(client: CDPSession, { x, y }: Omit<TouchPoint, "id">): Promise<void> {
  /**
   * The two fingers.
   *
   * @param gap - How far each is from the middle.
   * @returns The points.
   */
  const pair = (gap: number): TouchPoint[] => [
    { x: x - gap, y, id: 1 },
    { x: x + gap, y, id: 2 },
  ];
  await touch(client, "touchStart", pair(SPREAD.from));
  for (let step = 1; step <= SPREAD.steps; step += 1)
    await touch(client, "touchMove", pair(SPREAD.from + step * SPREAD.by));
  await touch(client, "touchEnd", []);
}
