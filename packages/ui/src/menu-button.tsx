/** MenuButton: a word that opens a menu, for a menu bar such as File and Edit (arrow keys, Escape, typeahead, RTL). */
import * as RadixMenu from "@radix-ui/react-dropdown-menu";
import type { ReactElement } from "react";
import { MenuContent, type MenuButtonItem } from "./menu-content";
import { FOCUS_RING, PRESS_CLASSES, cx } from "./styles";

export type { MenuButtonItem } from "./menu-content";

/** Props for {@link MenuButton}. */
export interface MenuButtonProps {
  /** The visible word, for example "File" (already translated). */
  readonly label: string;
  /** The entries, in order. */
  readonly items: readonly MenuButtonItem[];
  /** Reading direction of the menu; pass the page direction ("rtl" for Arabic). */
  readonly dir?: "rtl" | "ltr";
  /** Opens the menu on first render (used by stories). */
  readonly defaultOpen?: boolean;
  /** Extra classes for the trigger. */
  readonly className?: string;
}

/**
 * Renders the word and its menu. Non-modal like {@link ActionMenu}, because an entry usually opens a dialog.
 *
 * @param props - Word, entries and direction.
 * @returns The menu.
 * @example
 * <MenuButton label={t("menu.edit")} items={[{ key: "undo", label: t("undo"), shortcut: "Ctrl+Z", onSelect: undo }]} />
 */
export function MenuButton({
  label,
  items,
  dir,
  defaultOpen,
  className,
}: Readonly<MenuButtonProps>): ReactElement {
  return (
    <RadixMenu.Root dir={dir} modal={false} defaultOpen={defaultOpen}>
      <RadixMenu.Trigger
        className={cx(
          "min-h-11 rounded-md px-3 text-sm font-semibold text-text hover:bg-surface-hover state-open:bg-surface-hover",
          PRESS_CLASSES,
          FOCUS_RING,
          className,
        )}
      >
        {label}
      </RadixMenu.Trigger>
      <MenuContent items={items} align="start" />
    </RadixMenu.Root>
  );
}
