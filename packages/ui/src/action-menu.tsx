/** ActionMenu: the "more actions" menu of a row, built on Radix DropdownMenu (arrow keys, Escape, typeahead, RTL). */
import * as RadixMenu from "@radix-ui/react-dropdown-menu";
import type { ReactElement } from "react";
import { IconButton } from "./icon-button";
import { MoreIcon } from "./icons";
import { MenuContent, type ActionMenuItem } from "./menu-content";

export type { ActionMenuItem } from "./menu-content";

/** Props for {@link ActionMenu}. */
export interface ActionMenuProps {
  /** Accessible name of the trigger, for example "More actions for Linen" (already translated). */
  readonly label: string;
  /** The entries, in order. */
  readonly items: readonly ActionMenuItem[];
  /** Reading direction of the menu; pass the page direction ("rtl" for Arabic). */
  readonly dir?: "rtl" | "ltr";
  /** Extra classes for the trigger. */
  readonly className?: string;
}

/**
 * Renders a three-dots button that opens a menu of actions.
 * The menu is non-modal: an entry usually opens a dialog, and a modal menu leaves the page hidden from screen readers when it hands over to one.
 *
 * @param props - Trigger name, entries and direction.
 * @returns The menu.
 * @example
 * <ActionMenu label={t("moreFor", { name })} items={[{ key: "delete", label: t("delete"), onSelect: remove, tone: "danger" }]} />
 */
export function ActionMenu({ label, items, dir, className }: Readonly<ActionMenuProps>): ReactElement {
  return (
    <RadixMenu.Root dir={dir} modal={false}>
      <RadixMenu.Trigger asChild>
        <IconButton label={label} className={className}>
          <MoreIcon className="size-5" />
        </IconButton>
      </RadixMenu.Trigger>
      <MenuContent items={items} align="end" />
    </RadixMenu.Root>
  );
}
