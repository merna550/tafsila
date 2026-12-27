/** Sheet: a panel that slides in from the start, end or bottom edge (drawer); same behaviour as {@link Dialog}. */
import type { ReactElement } from "react";
import { ModalFrame, type ModalProps } from "./modal-frame";

/** Edge a sheet attaches to; "start" and "end" follow the reading direction. */
export type SheetSide = "start" | "end" | "bottom";

/** Props for {@link Sheet}: the dialog props plus the edge. */
export interface SheetProps extends ModalProps {
  /** Edge to attach to; defaults to "end". */
  readonly side?: SheetSide;
  /** "wide" widens a start or end drawer to a form width (36rem on large screens); defaults to "narrow". */
  readonly width?: "narrow" | "wide";
}

/** Panel classes per edge (logical properties, so RTL mirrors automatically). */
export const SHEET_SIDE_CLASSES: Record<SheetSide, string> = {
  start:
    "inset-y-0 start-0 w-4/5 max-w-sm state-open:animate-slide-in-start state-closed:animate-slide-out-start",
  end: "inset-y-0 end-0 w-4/5 max-w-sm state-open:animate-slide-in-end state-closed:animate-slide-out-end",
  bottom:
    "inset-x-0 bottom-0 max-h-4/5 rounded-t-xl state-open:animate-slide-in-bottom state-closed:animate-slide-out-bottom",
};

/** Panel classes of a wide side drawer: full width on a phone, a form width from the small breakpoint. */
const WIDE_CLASSES = "w-full sm:max-w-xl";

/**
 * Renders a drawer attached to one edge.
 *
 * @param props - Dialog props plus `side`.
 * @returns The sheet element.
 * @example
 * <Sheet side="start" trigger={<IconButton label={t("nav.open")}>...</IconButton>} title={t("nav.menu")} closeLabel={t("common.close")}>...</Sheet>
 */
export function Sheet({ side = "end", width = "narrow", ...rest }: Readonly<SheetProps>): ReactElement {
  const base = SHEET_SIDE_CLASSES[side];
  const panel =
    width === "wide" && side !== "bottom" ? `${base.replace(" w-4/5 max-w-sm", "")} ${WIDE_CLASSES}` : base;
  return <ModalFrame {...rest} panelClassName={panel} stickyFooter={width === "wide"} />;
}
