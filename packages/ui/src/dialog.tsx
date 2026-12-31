/** Dialog: a centred modal window (focus trapped, closes on Escape) built on Radix Dialog. */
import type { ReactElement } from "react";
import { ModalFrame, type ModalProps } from "./modal-frame";

/** Props for {@link Dialog}. */
export interface DialogProps extends ModalProps {
  /** "wide" fits a table or a form with several columns; "extra-wide" fits two panes side by side and keeps the footer in view; defaults to "narrow". */
  readonly width?: "narrow" | "wide" | "extra-wide";
  /** Opt-in header, body and footer bands (header and footer over dividers, the footer tinted): the look of the workshop forms. */
  readonly sectioned?: boolean;
}

/** Centres the panel without physical-direction classes. */
const DIALOG_PANEL =
  "inset-0 m-auto h-fit max-h-11/12 w-11/12 rounded-lg state-open:animate-pop-in state-closed:animate-pop-out";

/** Maximum width per `width` value. */
export const DIALOG_WIDTH = { narrow: "max-w-md", wide: "max-w-2xl", "extra-wide": "max-w-4xl" } as const;

/**
 * Renders a centred modal dialog.
 *
 * @param props - Open state, title, close label, content and footer.
 * @returns The dialog element.
 * @example
 * <Dialog open={open} onOpenChange={setOpen} title={t("client.delete")} closeLabel={t("common.close")} footer={<Button variant="danger">{t("common.delete")}</Button>}>...</Dialog>
 */
export function Dialog({ width = "narrow", ...rest }: Readonly<DialogProps>): ReactElement {
  return (
    <ModalFrame
      {...rest}
      panelClassName={`${DIALOG_PANEL} ${DIALOG_WIDTH[width]}`}
      stickyFooter={width === "extra-wide"}
    />
  );
}
