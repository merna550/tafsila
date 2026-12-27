/** Buttons that sit on photo tiles: the round remove badge and the dashed "add" tile. */
import type { ButtonHTMLAttributes, ReactElement } from "react";
import { CloseIcon, PlusIcon } from "./icons";
import { DISABLED, FOCUS_RING, PRESS_CLASSES, cx } from "./styles";

/** Props for {@link PhotoRemoveButton}. */
export interface PhotoRemoveButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  /** Accessible name, for example "Remove photo 2" (already translated). Required because there is no visible text. */
  readonly label: string;
}

/**
 * Renders a 44px touch target holding a small round "x" badge, placed at the start-top corner of a photo.
 * The parent tile must be `relative`.
 *
 * @param props - Button props plus the required `label`.
 * @returns The remove button.
 * @example
 * <PhotoRemoveButton label={t("remove", { n })} onClick={onRemove} disabled={busy} />
 */
export function PhotoRemoveButton({
  label,
  className,
  type = "button",
  ...rest
}: Readonly<PhotoRemoveButtonProps>): ReactElement {
  return (
    <button
      type={type}
      aria-label={label}
      className={cx(
        PRESS_CLASSES,
        "absolute start-1 top-1 flex size-11 items-center justify-center rounded-full text-text",
        FOCUS_RING,
        DISABLED,
        className,
      )}
      {...rest}
    >
      <span className="flex size-7 items-center justify-center rounded-full bg-surface shadow-card">
        <CloseIcon className="size-4" />
      </span>
    </button>
  );
}

/** Props for {@link AddTile}: native button props; the plus icon and optional text are drawn inside. */
export type AddTileProps = ButtonHTMLAttributes<HTMLButtonElement>;

/**
 * Renders a dashed tile with a plus icon and optional text, for "add a photo". The caller sets its size.
 *
 * @param props - Button props; `children` is the optional visible text.
 * @returns The add tile.
 * @example
 * <AddTile className="size-28" onClick={choose}>{t("add")}</AddTile>
 */
export function AddTile({
  className,
  type = "button",
  children,
  ...rest
}: Readonly<AddTileProps>): ReactElement {
  return (
    <button
      type={type}
      className={cx(
        PRESS_CLASSES,
        "flex flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-border bg-surface text-sm font-semibold text-primary hover:bg-surface-hover",
        FOCUS_RING,
        DISABLED,
        className,
      )}
      {...rest}
    >
      <PlusIcon className="size-5" />
      {children}
    </button>
  );
}
