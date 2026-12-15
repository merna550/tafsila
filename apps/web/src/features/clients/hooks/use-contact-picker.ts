"use client";
/** The one place that touches the browser's Contact Picker API (Android Chrome only). */
import { useSyncExternalStore } from "react";
import type { ContactPicker, PickedContact } from "../model/client-import";

/** The part of `navigator.contacts` this app uses. */
interface ContactsApi {
  select(properties: string[], options: { multiple: boolean }): Promise<PickedContact[]>;
}

/**
 * Whether the browser has the Contact Picker API.
 *
 * @returns True when `navigator.contacts` and `ContactsManager` exist.
 */
function hasPicker(): boolean {
  return "contacts" in navigator && "ContactsManager" in window;
}

/**
 * Subscribes to nothing: support does not change while the page is open.
 *
 * @returns A no-op unsubscribe.
 */
function noSubscription(): () => void {
  return () => undefined;
}

/**
 * Feature-detects the picker and exposes it.
 *
 * @returns Support flag and the pick function.
 */
export function useContactPicker(): ContactPicker {
  const supported = useSyncExternalStore(noSubscription, hasPicker, () => false);
  return {
    supported,
    pick: () =>
      (navigator as Navigator & { contacts: ContactsApi }).contacts.select(["name", "tel"], {
        multiple: true,
      }),
  };
}
