"use client";
/** Hook that tells whether the screen is wide enough to edit; below that the editor only shows and exports. */
import { useSyncExternalStore } from "react";

/** The `lg` step of the design system, as in the panels' classes. */
const WIDE_SCREEN = "(min-width: 64rem)";

/**
 * Listens for the screen crossing the step.
 *
 * @param onChange - Called when it does.
 * @returns Stops listening.
 */
function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(WIDE_SCREEN);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Follows the width of the screen.
 *
 * @returns True on a tablet or a computer.
 */
export function useCanEdit(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE_SCREEN).matches,
    () => true,
  );
}
