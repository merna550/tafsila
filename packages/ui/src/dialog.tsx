/** Dialog: a centred modal window (focus trapped, closes on Escape) built on Radix Dialog. */
import type { ReactElement } from "react";
import { ModalFrame, type ModalProps } from "./modal-frame";

/** Props for {@link Dialog}. */
export interface DialogProps extends ModalProps {
  /** "wide" fits a table or a form with several columns; defaults to "narrow". */
  readonly width?: "narrow" | "wide";
}

/** Centres the panel without physical-direction classes. */
const DIALOG_PANEL = "inset-0 m-auto h-fit max-h-11/12 w-11/12 rounded-lg";

/** Maximum width per `width` value. */
export const DIALOG_WIDTH = { narrow: "max-w-md", wide: "max-w-2xl" } as const;

/**
 * Renders a centred modal dialog.
 *
 * @param props - Open state, title, close label, content and footer.
 * @returns The dialog element.
 * @example
 * <Dialog open={open} onOpenChange={setOpen} title={t("client.delete")} closeLabel={t("common.close")} footer={<Button variant="danger">{t("common.delete")}</Button>}>...</Dialog>
 */
export function Dialog({ width = "narrow", ...rest }: Readonly<DialogProps>): ReactElement {
  return <ModalFrame {...rest} panelClassName={`${DIALOG_PANEL} ${DIALOG_WIDTH[width]}`} />;
}
