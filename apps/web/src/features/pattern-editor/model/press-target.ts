/** Which part of the drawing an element belongs to, read from its data attributes. */

/**
 * Reads an attribute of the nearest element that has it.
 *
 * @param target - Where the press started.
 * @param name - The attribute.
 * @returns Its value, or undefined.
 */
function closestValue(target: EventTarget | null, name: string): string | undefined {
  if (!(target instanceof Element)) return undefined;
  return target.closest(`[${name}]`)?.getAttribute(name) ?? undefined;
}

/**
 * The piece under a press.
 *
 * @param target - Where the press started.
 * @returns Its id, or undefined for empty canvas.
 */
export function pieceIdAt(target: EventTarget | null): string | undefined {
  return closestValue(target, "data-piece-id");
}

/**
 * The edge under a press.
 *
 * @param target - Where the press started.
 * @returns Its id, or undefined.
 */
export function edgeIdAt(target: EventTarget | null): string | undefined {
  return closestValue(target, "data-edge-id");
}

/**
 * The open line under a press.
 *
 * @param target - Where the press started.
 * @returns Its id, or undefined.
 */
export function lineIdAt(target: EventTarget | null): string | undefined {
  return closestValue(target, "data-line-id");
}

/**
 * The guide under a press.
 *
 * @param target - Where the press started.
 * @returns Its id, or undefined.
 */
export function guideIdAt(target: EventTarget | null): string | undefined {
  return closestValue(target, "data-guide-id");
}
