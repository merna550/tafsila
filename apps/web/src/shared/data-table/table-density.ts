"use client";
/** The row density of every table: one choice per device, kept in `localStorage` and shared by all tables on the page. */
import { useCallback, useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/shared/storage/safe-storage";

/** How tall the rows are. */
export type TableDensity = "comfortable" | "compact";

/** Storage key of the choice. */
export const DENSITY_KEY = "tafsila.table-density";

/** Event name that tells tables in the same tab the choice changed (`storage` fires only in other tabs). */
const CHANGE_EVENT = "tafsila:table-density";

/**
 * Turns a stored value into a density; anything unknown means comfortable.
 *
 * @param value - What was read from storage.
 * @returns The density.
 */
export function parseDensity(value: unknown): TableDensity {
  return value === "compact" ? "compact" : "comfortable";
}

/**
 * Subscribes to changes made in this tab or in another one.
 *
 * @param notify - Called when the choice may have changed.
 * @returns The unsubscribe function.
 */
function subscribe(notify: () => void): () => void {
  window.addEventListener("storage", notify);
  window.addEventListener(CHANGE_EVENT, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(CHANGE_EVENT, notify);
  };
}

/**
 * Reads the stored density (comfortable on the server, so hydration matches).
 *
 * @returns The current density.
 */
function getSnapshot(): TableDensity {
  return parseDensity(readJson(DENSITY_KEY));
}

/**
 * Reads and sets the table density of this device.
 *
 * @returns The density and its setter.
 */
export function useTableDensity(): readonly [TableDensity, (next: TableDensity) => void] {
  const density = useSyncExternalStore(subscribe, getSnapshot, (): TableDensity => "comfortable");
  const setDensity = useCallback((next: TableDensity) => {
    writeJson(DENSITY_KEY, next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);
  return [density, setDensity] as const;
}
