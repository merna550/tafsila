/** MenuContent: the open part shared by {@link ActionMenu} and {@link MenuButton}. */
import * as RadixMenu from "@radix-ui/react-dropdown-menu";
import type { ReactElement } from "react";
import { cx } from "./styles";

/** One entry of a menu. */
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

/** One entry of a menu bar menu. */
export interface MenuButtonItem extends ActionMenuItem {
  /** Keys that do the same, for example "Ctrl+Z"; shown at the end of the entry, always left to right. */
  readonly shortcut?: string;
  /** The entry cannot be chosen now; it stays readable with the arrow keys. */
  readonly disabled?: boolean;
  /** Set for an entry that is switched on or off; a check mark shows when it is on. */
  readonly checked?: boolean;
  /** Draws a line above the entry, to start a new group. */
  readonly startsGroup?: boolean;
}

/** Props for {@link MenuContent}. */
interface MenuContentProps {
  /** The entries, in order. */
  readonly items: readonly MenuButtonItem[];
  /** Edge of the trigger the menu lines up with. */
  readonly align: "start" | "end";
}

/** Classes of the open menu. */
const CONTENT_CLASSES =
  "z-popover origin-(--radix-dropdown-menu-content-transform-origin) state-open:animate-pop-in state-closed:animate-pop-out min-w-44 overflow-hidden rounded-md border border-line bg-surface shadow-popover";

/** Classes of one entry. */
const ITEM_CLASSES =
  "flex min-h-11 cursor-pointer select-none items-center px-3 text-base outline-none data-highlighted:bg-surface-hover data-disabled:cursor-not-allowed data-disabled:text-muted";

/** Width kept in front of every entry of a menu that has a switch, so the texts line up. */
const CHECK_CLASSES = "w-6 shrink-0 text-primary";

/**
 * Renders one entry. A switch is a checkbox item, so its state is announced.
 *
 * @param props - Component props.
 * @param props.item - The entry.
 * @param props.hasChecks - Whether the menu keeps room for check marks.
 * @returns The entry with the line above it, if any.
 */
function MenuItem({ item, hasChecks }: Readonly<{ item: MenuButtonItem; hasChecks: boolean }>): ReactElement {
  const shared = {
    onSelect: item.onSelect,
    disabled: item.disabled,
    "aria-label": item.ariaLabel,
    className: cx(ITEM_CLASSES, item.tone === "danger" ? "text-danger" : "text-text"),
  };
  const body = (
    <>
      {hasChecks ? (
        <span aria-hidden="true" className={CHECK_CLASSES}>
          {item.checked ? "✓" : ""}
        </span>
      ) : null}
      {item.label}
      {item.shortcut ? (
        <span dir="ltr" className="ms-auto ps-6 text-sm text-muted">
          {item.shortcut}
        </span>
      ) : null}
    </>
  );
  return (
    <>
      {item.startsGroup ? <RadixMenu.Separator className="my-1 h-px bg-line" /> : null}
      {item.checked === undefined ? (
        <RadixMenu.Item {...shared}>{body}</RadixMenu.Item>
      ) : (
        <RadixMenu.CheckboxItem {...shared} checked={item.checked}>
          {body}
        </RadixMenu.CheckboxItem>
      )}
    </>
  );
}

/**
 * Renders the open menu in a portal.
 *
 * @param props - The entries and the edge to line up with.
 * @returns The menu.
 */
export function MenuContent({ items, align }: Readonly<MenuContentProps>): ReactElement {
  const hasChecks = items.some((item) => item.checked !== undefined);
  return (
    <RadixMenu.Portal>
      <RadixMenu.Content align={align} sideOffset={4} className={CONTENT_CLASSES}>
        {items.map((item) => (
          <MenuItem key={item.key} item={item} hasChecks={hasChecks} />
        ))}
      </RadixMenu.Content>
    </RadixMenu.Portal>
  );
}
