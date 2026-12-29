"use client";
/** The two pills over the canvas: the place under the pointer, and the zoom (issue #550). */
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

/** Look of a pill. */
const PILL_CLASSES =
  "absolute bottom-3 flex items-center rounded-lg border border-line bg-surface text-sm font-semibold text-text shadow-popover";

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
    <span aria-hidden="true" dir="auto" className={`${PILL_CLASSES} pointer-events-none end-3 px-3 py-1`}>
      {t("cursor", { x: cmText(x), y: cmText(y) })}
    </span>
  );
}

/** Props of {@link CanvasControls}. */
type CanvasControlsProps = Pick<CanvasHandle, "zoomIn" | "zoomOut" | "fitAll"> & {
  /** Pixels per mm. */
  readonly zoom: number;
};

/**
 * The zoom buttons with the percentage of real size.
 *
 * @param props - The zoom and the actions.
 * @returns The pill.
 */
export function CanvasControls({
  zoom,
  zoomIn,
  zoomOut,
  fitAll,
}: Readonly<CanvasControlsProps>): ReactElement {
  const t = useTranslations("patternEditor");
  return (
    <div role="group" aria-label={t("canvas.zoom")} className={`${PILL_CLASSES} start-8`}>
      <IconButton label={t("menu.zoomOut")} onClick={zoomOut}>
        <EditorIcon>
          <path d="M5 12h14" />
        </EditorIcon>
      </IconButton>
      <span className="w-12 text-center" data-testid="editor-zoom">
        {t("canvas.percent", { value: Math.round((zoom / PX_PER_MM) * 100) })}
      </span>
      <IconButton label={t("menu.zoomIn")} onClick={zoomIn}>
        <EditorIcon>
          <path d="M5 12h14M12 5v14" />
        </EditorIcon>
      </IconButton>
      <IconButton label={t("menu.fitAll")} onClick={fitAll}>
        <EditorIcon>
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </EditorIcon>
      </IconButton>
    </div>
  );
}
