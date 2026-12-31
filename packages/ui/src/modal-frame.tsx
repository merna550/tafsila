/** ModalFrame: the shared Radix Dialog structure behind {@link Dialog} and {@link Sheet} (overlay, title, close button, focus trap). */
import * as RadixDialog from "@radix-ui/react-dialog";
import type { ReactElement, ReactNode } from "react";
import { CloseIcon } from "./icons";
import { IconButton } from "./icon-button";
import { cx } from "./styles";

/** Props shared by every modal surface. */
export interface ModalProps {
  /** Controlled open state. */
  readonly open?: boolean;
  /** Called when the modal asks to open or close (Escape, overlay click, close button). */
  readonly onOpenChange?: (open: boolean) => void;
  /** Element that opens the modal; optional when `open` is controlled. */
  readonly trigger?: ReactElement;
  /** Heading (already translated); announced as the modal's name. */
  readonly title: ReactNode;
  /** Optional explanation announced after the title. */
  readonly description?: ReactNode;
  /** Accessible label of the close button (already translated). */
  readonly closeLabel: string;
  /** Body content. */
  readonly children?: ReactNode;
  /** Optional footer slot, for example action buttons. */
  readonly footer?: ReactNode;
  /** Reading direction; pass the page direction. */
  readonly dir?: "rtl" | "ltr";
}

/** Props for {@link ModalFrame}: the shared props plus the classes that place the panel. */
export interface ModalFrameProps extends ModalProps {
  /** Classes that position and size the panel. */
  readonly panelClassName: string;
  /** Keeps the footer in view at the bottom of a long, scrolling panel (wide forms). */
  readonly stickyFooter?: boolean;
  /** Lays the panel out in three bands: a header with the title and description over a divider, the body, and a tinted footer over a divider. */
  readonly sectioned?: boolean;
}

/**
 * Keeps Escape for an open combobox list: the first Escape closes the list, the next one closes the modal.
 *
 * @param event - Radix's Escape event.
 */
function keepEscapeForOpenList(event: KeyboardEvent): void {
  const target = event.target;
  if (target instanceof HTMLElement && target.getAttribute("role") === "combobox") {
    if (target.getAttribute("aria-expanded") === "true") event.preventDefault();
  }
}

/**
 * The title row: the title, the close button and, in the sectioned look, the description under the title.
 *
 * @param props - Title, description, close label and the look.
 * @returns The row.
 */
function ModalHeader({
  title,
  description,
  closeLabel,
  sectioned,
}: Readonly<
  Pick<ModalProps, "title" | "description" | "closeLabel"> & { sectioned: boolean }
>): ReactElement {
  return (
    <>
      <div
        className={cx(
          "flex items-start justify-between gap-3",
          sectioned && "border-b border-line px-6 py-4",
        )}
      >
        <div className="flex min-w-0 flex-col gap-1">
          <RadixDialog.Title className="text-xl font-bold text-text">{title}</RadixDialog.Title>
          {sectioned && description ? (
            <RadixDialog.Description className="text-sm text-muted">{description}</RadixDialog.Description>
          ) : null}
        </div>
        <RadixDialog.Close asChild>
          <IconButton label={closeLabel} variant="text">
            <CloseIcon className="size-5" />
          </IconButton>
        </RadixDialog.Close>
      </div>
      {description && !sectioned ? (
        <RadixDialog.Description className="text-base text-muted">{description}</RadixDialog.Description>
      ) : null}
    </>
  );
}

/**
 * The footer slot, or nothing when it is empty.
 *
 * @param props - The footer content and the look.
 * @returns The footer.
 */
function ModalFooter({
  children,
  stickyFooter,
  sectioned,
}: Readonly<{ children: ReactNode; stickyFooter: boolean; sectioned: boolean }>): ReactElement | null {
  if (!children) return null;
  return (
    <div
      className={cx(
        "flex flex-wrap items-center justify-end gap-2",
        stickyFooter && "sticky bottom-0 -mx-5 -mb-5 border-t border-line bg-surface px-5 py-3",
        sectioned && "border-t border-line bg-background px-6 py-4",
      )}
    >
      {children}
    </div>
  );
}

/**
 * Renders a modal with an overlay, a labelled panel and a close button.
 *
 * @param props - Shared modal props and the panel classes.
 * @returns The modal element; focus is trapped and Escape closes it.
 */
export function ModalFrame({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  closeLabel,
  children,
  footer,
  dir,
  panelClassName,
  stickyFooter = false,
  sectioned = false,
}: Readonly<ModalFrameProps>): ReactElement {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <RadixDialog.Trigger asChild>{trigger}</RadixDialog.Trigger> : null}
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-overlay bg-text/50 state-open:animate-fade-in state-closed:animate-fade-out" />
        <RadixDialog.Content
          dir={dir}
          onEscapeKeyDown={keepEscapeForOpenList}
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cx(
            "fixed z-modal flex flex-col overflow-y-auto bg-surface shadow-overlay",
            sectioned ? "gap-0" : "gap-4 p-5",
            panelClassName,
          )}
        >
          <ModalHeader
            title={title}
            description={description}
            closeLabel={closeLabel}
            sectioned={sectioned}
          />
          <div className={cx("text-base text-text", sectioned && "px-6 py-5")}>{children}</div>
          <ModalFooter stickyFooter={stickyFooter} sectioned={sectioned}>
            {footer}
          </ModalFooter>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
