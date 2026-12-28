/** The three ways to start a pattern on /designs/new, and which one is open by default. */

/** An entry card: from scratch, from one of the user's designs, or from a photo or file. */
export type StartMode = "scratch" | "library" | "file";

/** Modes that open a panel today (from scratch waits for the editor, #540). */
export const LIVE_MODES: readonly StartMode[] = ["library", "file"];

/**
 * Narrows a raw `?mode=` value to a live mode.
 *
 * @param value - The raw parameter.
 * @returns The mode, or undefined when absent or not live.
 */
export function parseStartMode(value: string | undefined): StartMode | undefined {
  return LIVE_MODES.find((mode) => mode === value);
}

/**
 * Picks the open card: the one in the address, else the library when the user has designs, else the file card.
 *
 * @param requested - Mode from the address.
 * @param designTotal - Number of the user's designs, or null while loading.
 * @returns The mode, or null while it cannot be known yet.
 */
export function resolveStartMode(
  requested: StartMode | undefined,
  designTotal: number | null,
): StartMode | null {
  if (requested !== undefined) return requested;
  if (designTotal === null) return null;
  return designTotal > 0 ? "library" : "file";
}
