/** The entries of the "More" sheet on a phone: the menus of the wide screen without what the phone has elsewhere. */
import type { MenuButtonItem } from "@tafsila/ui";
import type { EditorMenu } from "./types";

/** Entries left out, as `menu.entry`: they are buttons of the phone screen, not built yet, or for a keyboard. */
const LEFT_OUT: ReadonlySet<string> = new Set([
  "file.leave",
  "edit.undo",
  "edit.redo",
  "view.in",
  "view.out",
  "pattern.new",
  "measurements.show",
  "help.keys",
]);

/** A group of entries. */
export interface PhoneMenuGroup {
  /** Message key under `patternEditor.menu`. */
  readonly key: EditorMenu["key"];
  /** Its entries. */
  readonly items: readonly MenuButtonItem[];
}

/**
 * Picks the entries.
 *
 * @param menus - The menus of the wide screen.
 * @returns The groups that still have an entry.
 */
export function phoneMenuGroups(menus: readonly EditorMenu[]): readonly PhoneMenuGroup[] {
  return menus
    .map(({ key, items }) => ({ key, items: items.filter((item) => !LEFT_OUT.has(`${key}.${item.key}`)) }))
    .filter(({ items }) => items.length > 0);
}
