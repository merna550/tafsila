"use client";
/** The two controls over the canvas: the place under the pointer, and the zoom (issue #550). */
import { IconButton } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactElement, type RefObject } from "react";
import type { PxPoint, Viewport } from "@/shared/viewport";
import { cmText } from "../../model/cm-text";
import { toCanvas } from "../../model/hit-test";
import type { CanvasHandle } from "../../model/types";
import { EditorIcon } from "../tool-icons";

/** Screen pixels per mm at real size, by the CSS definition of a millimetre. */
const PX_PER_MM = 96 / 25.4; // eslint-disable-line no-magic-numbers -- 96 px to the inch of 25.4 mm

/**
 * The place under the mouse, in cm; nothing shows without a mouse.
 *
 * @param props - Component props.
 * @param props.surfaceRef - The canvas.
 * @param props.viewport - The view.
 * @returns The pill.
 */
export function CursorReadout({
  surfaceRef,
  viewport,
}: Readonly<{ surfaceRef: RefObject<HTMLElement | null>; viewport: Viewport }>): ReactElement | null {
  const t = useTranslations("patternEditor.canvas");
  const [at, setAt] = useState<PxPoint | null>(null);
  useEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return;
    /**
     * Follows the mouse.
     *
     * @param e - The pointer event.
     */
    const follow = (e: PointerEvent): void => {
      if (e.pointerType !== "mouse") return;
      const { left, top } = surface.getBoundingClientRect();
      setAt({ x: e.clientX - left, y: e.clientY - top });
    };
    /**
     * Hides the pill.
     *
     * @returns Nothing.
     */
    const leave = (): void => setAt(null);
    surface.addEventListener("pointermove", follow);
    surface.addEventListener("pointerleave", leave);
    return () => {
      surface.removeEventListener("pointermove", follow);
      surface.removeEventListener("pointerleave", leave);
    };
  }, [surfaceRef]);
  if (!at) return null;
  const { x, y } = toCanvas(viewport, at);
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-3 end-3 flex items-center rounded-lg border border-line bg-surface px-3 py-1 text-sm font-semibold text-text shadow-popover"
    >
      <bdi>{t("cursor", { x: cmText(x), y: cmText(y) })}</bdi>
    </span>
  );
}

/** Props of {@link CanvasControls}. */
type CanvasControlsProps = Pick<CanvasHandle, "zoomIn" | "zoomOut" | "fitAll"> & {
  /** Pixels per mm. */
  readonly zoom: number;
};

/** Look of the zoom buttons: one pill on a wide screen, separate buttons of 48 px above each other on a phone. */
const ZOOM_CLASSES =
  "absolute bottom-3 start-3 flex flex-col-reverse gap-2 text-sm font-semibold text-text lg:start-8 lg:flex-row lg:items-center lg:gap-0 lg:rounded-lg lg:border lg:border-line lg:bg-surface lg:shadow-popover";
/** Look of one of them. */
const ZOOM_BUTTON_CLASSES =
  "max-lg:min-h-12 max-lg:w-12! max-lg:bg-surface max-lg:text-text! max-lg:shadow-popover";

/**
 * The zoom buttons with the percentage of real size. On a phone only plus and minus; "show all" is in the More sheet.
 *
 * @param props - The zoom and the actions.
 * @returns The buttons.
 */
export function CanvasControls({
  zoom,
  zoomIn,
  zoomOut,
  fitAll,
}: Readonly<CanvasControlsProps>): ReactElement {
  const t = useTranslations("patternEditor");
  return (
    <div role="group" aria-label={t("canvas.zoom")} className={ZOOM_CLASSES}>
      <IconButton label={t("menu.zoomOut")} onClick={zoomOut} className={ZOOM_BUTTON_CLASSES}>
        <EditorIcon>
          <path d="M5 12h14" />
        </EditorIcon>
      </IconButton>
      <span className="hidden w-12 text-center lg:inline" data-testid="editor-zoom">
        {t("canvas.percent", { value: Math.round((zoom / PX_PER_MM) * 100) })}
      </span>
      <IconButton
        label={t("menu.zoomIn")}
        onClick={zoomIn}
        className={ZOOM_BUTTON_CLASSES}
        data-testid="editor-zoom-in"
      >
        <EditorIcon>
          <path d="M5 12h14M12 5v14" />
        </EditorIcon>
      </IconButton>
      <IconButton label={t("menu.fitAll")} onClick={fitAll} className="hidden! lg:inline-flex!">
        <EditorIcon>
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </EditorIcon>
      </IconButton>
    </div>
  );
}
