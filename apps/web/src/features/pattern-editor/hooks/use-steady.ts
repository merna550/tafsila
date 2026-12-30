"use client";
/** Hook that keeps a value as it was while something is going on, for example a drag that must not be moved. */
import { useRef } from "react";

/**
 * Follows a value, except while it is held.
 *
 * @param value - The newest value.
 * @param isHeld - Whether the last value stays for now.
 * @returns The value to use.
 */
export function useSteady<T>(value: T, isHeld: boolean): T {
  const shown = useRef(value);
  if (!isHeld) shown.current = value;
  return shown.current;
}
