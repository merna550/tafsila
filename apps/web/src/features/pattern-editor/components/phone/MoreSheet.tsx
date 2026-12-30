"use client";
/** The "More" sheet on a phone: every action that has no button of its own (issue #550). */
import { Button, Sheet, type MenuButtonItem } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import type { PhoneMenuGroup } from "../../model/phone-menu";

/** Props of {@link MoreSheet}. */
interface MoreSheetProps {
  /** Whether it is open. */
  readonly open: boolean;
  /** Called when it opens or closes. */
  readonly onOpenChange: (open: boolean) => void;
  /** The entries, in groups. */
  readonly groups: readonly PhoneMenuGroup[];
  /** Opens the numbers of what is chosen. */
  readonly onProperties: () => void;
}

/**
 * One entry. A switch keeps the sheet open and shows its state.
 *
 * @param props - Component props.
 * @param props.item - The entry.
 * @param props.onDone - Closes the sheet.
 * @returns The button.
 */
function MoreItem({ item, onDone }: Readonly<{ item: MenuButtonItem; onDone: () => void }>): ReactElement {
  const isSwitch = item.checked !== undefined;
  return (
    <Button
      variant="text"
      role={isSwitch ? "switch" : undefined}
      aria-checked={item.checked}
      disabled={item.disabled}
      className="min-h-12! w-full justify-between! px-2! font-medium! text-text!"
      onClick={() => {
        // Closed first: the entry may open another sheet.
        if (!isSwitch) onDone();
        item.onSelect();
      }}
      data-testid={`more-${item.key}`}
    >
      {item.label}
      {isSwitch ? (
        <span aria-hidden="true" className="text-primary">
          {item.checked ? "✓" : ""}
        </span>
      ) : null}
    </Button>
  );
}

/**
 * Renders the sheet.
 *
 * @param props - The entries and the open state.
 * @returns The sheet.
 */
export function MoreSheet({
  open,
  onOpenChange,
  groups,
  onProperties,
}: Readonly<MoreSheetProps>): ReactElement {
  const t = useTranslations("patternEditor");
  const dir = DIRECTION[useLocale() as AppLocale];
  const properties = {
    key: "properties",
    label: t("phone.properties"),
    onSelect: onProperties,
  };
  /**
   * Closes the sheet.
   *
   * @returns Nothing.
   */
  const close = (): void => onOpenChange(false);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      side="bottom"
      dir={dir}
      title={t("phone.more")}
      closeLabel={t("phone.close")}
    >
      <MoreItem item={properties} onDone={close} />
      {groups.map(({ key, items }) => (
        <section key={key} aria-label={t(`menu.${key}`)} className="border-t border-line py-1">
          <h3 className="px-2 pt-2 text-sm font-semibold text-muted">{t(`menu.${key}`)}</h3>
          {items.map((item) => (
            <MoreItem key={item.key} item={item} onDone={close} />
          ))}
        </section>
      ))}
    </Sheet>
  );
}
