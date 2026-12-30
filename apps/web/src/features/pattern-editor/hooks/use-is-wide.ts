"use client";
/** Hook that tells whether the screen has room for the panels beside the canvas; below that the phone layout is used. */
import { useSyncExternalStore } from "react";

/** The `lg` step of the design system. */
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
 * @returns True on a computer or a tablet on its side.
 */
export function useIsWide(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE_SCREEN).matches,
    () => true,
  );
}
