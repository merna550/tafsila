"use client";
/** Hook that knows whether Space is held, which turns the pointer into a hand that moves the view. */
import { useEffect, useRef, type RefObject } from "react";

/** Controls that use Space themselves. */
const OWN_SPACE = "input, textarea, select, button, a, [contenteditable], [role='menu'], [role='dialog']";

/**
 * Follows the Space key while active. A control that uses Space keeps it.
 *
 * @param active - False when the screen does not use Space.
 * @returns A ref that is true while Space is held.
 */
export function useSpaceHeld(active: boolean): RefObject<boolean> {
  const held = useRef(false);
  useEffect(() => {
    if (!active) return;
    /**
     * Remembers the key and stops the page from scrolling.
     *
     * @param e - The key event.
     */
    const press = (e: KeyboardEvent): void => {
      if (e.code !== "Space" || (e.target instanceof Element && e.target.closest(OWN_SPACE))) return;
      e.preventDefault();
      held.current = true;
    };
    /**
     * Forgets the key when it goes up, or when the window loses the keyboard.
     *
     * @param e - The event.
     */
    const release = (e: Event): void => {
      if (!(e instanceof KeyboardEvent) || e.code === "Space") held.current = false;
    };
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", release);
    };
  }, [active]);
  return held;
}
