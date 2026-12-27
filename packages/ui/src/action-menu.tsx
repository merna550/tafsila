/** ActionMenu: the "more actions" menu of a row, built on Radix DropdownMenu (arrow keys, Escape, typeahead, RTL). */
import * as RadixMenu from "@radix-ui/react-dropdown-menu";
import type { ReactElement } from "react";
import { IconButton } from "./icon-button";
import { MoreIcon } from "./icons";
import { cx } from "./styles";

/** One entry of an {@link ActionMenu}. */
export interface ActionMenuItem {
  /** Stable key. */
  readonly key: string;
  /** Text shown to the user (already translated). */
  readonly label: string;
  /** Called when the entry is chosen; the menu closes. */
  readonly onSelect: () => void;
  /** Accessible name when the visible label is not enough, for example "Hide Satin" (already translated). */
  readonly ariaLabel?: string;
  /** `danger` colours a destructive entry. */
  readonly tone?: "danger";
}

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

/** Classes of the open menu. */
const CONTENT_CLASSES =
  "z-popover origin-(--radix-dropdown-menu-content-transform-origin) state-open:animate-pop-in state-closed:animate-pop-out min-w-44 overflow-hidden rounded-md border border-line bg-surface shadow-popover";

/** Classes of one entry. */
const ITEM_CLASSES =
  "flex min-h-11 cursor-pointer select-none items-center px-3 text-base outline-none data-highlighted:bg-surface-hover";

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
      <RadixMenu.Portal>
        <RadixMenu.Content align="end" sideOffset={4} className={CONTENT_CLASSES}>
          {items.map((item) => (
            <RadixMenu.Item
              key={item.key}
              onSelect={item.onSelect}
              aria-label={item.ariaLabel}
              className={cx(ITEM_CLASSES, item.tone === "danger" ? "text-danger" : "text-text")}
            >
              {item.label}
            </RadixMenu.Item>
          ))}
        </RadixMenu.Content>
      </RadixMenu.Portal>
    </RadixMenu.Root>
  );
}
