"use client";
/** Zoom and pan from Pointer Events (mouse, touch and pen), the wheel and the keyboard (issues #243, #550). */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import { PAN_STEP_PX, ZOOM_STEP, fitViewport, focusViewport, panBy, zoomAt } from "./viewport";
import {
  createPointerTracker,
  type PointerSample,
  type TapHandler,
  type TrackerActions,
} from "./pointer-tracker";
import type { MmBox, PxPoint, PxSize, Viewport } from "./types";
import { useSpaceHeld } from "./use-space-held";

/** Wheel zoom speed: zoom grows by `exp(-deltaY * this)` per event, in pixel mode. */
const WHEEL_ZOOM_PER_PX = 0.002;
/** Wheel `deltaMode` for lines, which a mouse sends instead of pixels: one line is about 20 px. */
const WHEEL_LINE_PX = 20;

/** The handlers to spread on the canvas container. */
export interface GestureHandlers {
  /** Starts a drag or a pinch. */
  readonly onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  /** Pans or pinches. */
  readonly onPointerMove: (e: PointerEvent<HTMLElement>) => void;
  /** Ends a gesture; a tap reports its target. */
  readonly onPointerUp: (e: PointerEvent<HTMLElement>) => void;
  /** Ends a gesture without a tap. */
  readonly onPointerCancel: (e: PointerEvent<HTMLElement>) => void;
  /** Arrow keys pan, plus and minus zoom, zero fits. */
  readonly onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
}

/** What the hook gives the viewer. */
export interface ViewportGestures {
  /** Attach to the element that receives the gestures. */
  readonly containerRef: RefObject<HTMLDivElement | null>;
  /** Container size in pixels (0 before the first layout). */
  readonly size: PxSize;
  /** Current zoom and pan. */
  readonly viewport: Viewport;
  /** Spread on the container. */
  readonly handlers: GestureHandlers;
  /** Fits the whole sheet and resumes auto-fit on resize. */
  readonly fit: () => void;
  /** Zooms in one step around the centre. */
  readonly zoomIn: () => void;
  /** Zooms out one step around the centre. */
  readonly zoomOut: () => void;
  /** Frames a box. */
  readonly zoomToBox: (box: MmBox) => void;
}

/** What a screen can change about the gestures. */
export interface GestureOptions {
  /**
   * `any` (default): a drag with one finger or the main button moves the view. `aux`: only the middle button, Space or
   * two fingers do, so the main button is free for the drawing.
   */
  readonly panWith?: "any" | "aux";
  /** Offered each press that does not pan; a returned session gets the drag instead of the view. */
  readonly claim?: TrackerActions["claim"];
}

/** The box shown at first and by "fit"; it starts at 0, 0 unless it says otherwise. */
type FitContent = Pick<MmBox, "widthMm" | "heightMm"> & Partial<MmBox>;

/**
 * Container-relative position of a pointer or mouse event.
 *
 * @param el - The container.
 * @param e - Anything with client coordinates.
 * @returns The position in container pixels.
 */
function local(el: HTMLElement, e: { clientX: number; clientY: number }): PxPoint {
  const r = el.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

/**
 * Keyboard action for a key: physical arrow directions (the canvas never mirrors), plus, minus and zero.
 *
 * @param key - `KeyboardEvent.key`.
 * @returns The change to apply, or null for any other key.
 */
function keyAction(key: string): ((vp: Viewport, centre: PxPoint, fit: Viewport) => Viewport) | null {
  switch (key) {
    case "ArrowLeft":
      return (vp) => panBy(vp, -PAN_STEP_PX, 0);
    case "ArrowRight":
      return (vp) => panBy(vp, PAN_STEP_PX, 0);
    case "ArrowUp":
      return (vp) => panBy(vp, 0, -PAN_STEP_PX);
    case "ArrowDown":
      return (vp) => panBy(vp, 0, PAN_STEP_PX);
    case "+":
    case "=":
      return (vp, c) => zoomAt(vp, ZOOM_STEP, c);
    case "-":
    case "_":
      return (vp, c) => zoomAt(vp, 1 / ZOOM_STEP, c);
    case "0":
      return (_vp, _c, fit) => fit;
    default:
      return null;
  }
}

/**
 * Tracks the container's size.
 *
 * @param ref - The container.
 * @returns Its size in pixels (0 before the first layout).
 */
function useContainerSize(ref: RefObject<HTMLDivElement | null>): PxSize {
  const [size, setSize] = useState<PxSize>({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    /**
     * Stores the current size.
     *
     * @returns Nothing.
     */
    const read = (): void => setSize({ width: el.clientWidth, height: el.clientHeight });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/**
 * Zooms at the cursor on the wheel (a trackpad pinch arrives as a wheel too). The listener is not passive so the page
 * does not scroll or zoom meanwhile.
 *
 * @param ref - The container.
 * @param apply - Applies a change to the viewport.
 */
function useWheelZoom(
  ref: RefObject<HTMLDivElement | null>,
  apply: (change: (vp: Viewport) => Viewport) => void,
): void {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    /**
     * Zooms at the cursor.
     *
     * @param e - The wheel event.
     */
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      const px = e.deltaMode === 1 ? e.deltaY * WHEEL_LINE_PX : e.deltaY;
      const anchor = local(el, e);
      apply((vp) => zoomAt(vp, Math.exp(-px * WHEEL_ZOOM_PER_PX), anchor));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [ref, apply]);
}

/** `PointerEvent.button` of the middle mouse button. */
const MIDDLE_BUTTON = 1;

/**
 * The pointer part of the handlers, around one tracker that lives as long as the component.
 *
 * @param apply - Applies a change to the viewport.
 * @param onTap - Called with the element a tap started on.
 * @param options - Who may pan and who may claim a press.
 * @returns The pointer handlers.
 */
function usePointerHandlers(
  apply: TrackerActions["apply"],
  onTap: TapHandler,
  options: GestureOptions,
): Pick<GestureHandlers, "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel"> {
  const latest = useRef({ onTap, options });
  latest.current = { onTap, options };
  const spaceHeld = useSpaceHeld(options.panWith === "aux");
  return useMemo(() => {
    const tracker = createPointerTracker({
      apply,
      tap: (target, at) => latest.current.onTap(target, at),
      claim: (press) => {
        const session = latest.current.options.claim?.(press) ?? null;
        // The view must stay where it is under a drag, so a resize no longer fits it again.
        if (session) apply((vp) => vp);
        return session;
      },
      pansAlways: () => latest.current.options.panWith !== "aux",
    });
    /**
     * Reads an event.
     *
     * @param e - The event.
     * @returns The sample.
     */
    const sample = (e: PointerEvent<HTMLElement>): PointerSample => ({
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      at: local(e.currentTarget, e),
    });
    return {
      onPointerDown: (e) => {
        const isAux = latest.current.options.panWith === "aux";
        const isMiddle = isAux && e.button === MIDDLE_BUTTON;
        if (e.pointerType === "mouse" && e.button !== 0 && !isMiddle) return;
        // Stops the automatic scrolling some browsers start with the middle button.
        if (isMiddle) e.preventDefault();
        const accepted = tracker.down({
          ...sample(e),
          target: e.target,
          pans: isMiddle || spaceHeld.current,
        });
        if (accepted) e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e) => tracker.move(sample(e)),
      onPointerUp: (e) => tracker.up(e.pointerId, false),
      onPointerCancel: (e) => tracker.up(e.pointerId, true),
    };
  }, [apply, spaceHeld]);
}

/**
 * Owns the viewport. It fits the sheet on the first layout and on every resize until the user moves it.
 *
 * @param sheet - What to fit, in mm.
 * @param onTap - Called with the element a press started on when it ends without moving.
 * @param options - Who may pan and who may claim a press; the default is the viewer's.
 * @returns The viewport, the handlers to spread on the container and the actions.
 */
export function useViewportGestures(
  sheet: FitContent,
  onTap: TapHandler,
  options: GestureOptions = {},
): ViewportGestures {
  const containerRef = useRef<HTMLDivElement>(null);
  const size = useContainerSize(containerRef);
  const [viewport, setViewport] = useState<Viewport>({ zoom: 1, tx: 0, ty: 0 });
  const touched = useRef(false);
  const fitted = useMemo(() => fitViewport(sheet, size), [sheet, size]);
  const centre = useMemo(() => ({ x: size.width / 2, y: size.height / 2 }), [size]);

  useEffect(() => {
    if (!touched.current && size.width > 0) setViewport(fitted);
  }, [fitted, size.width]);

  const apply = useCallback((change: (vp: Viewport) => Viewport) => {
    touched.current = true;
    setViewport(change);
  }, []);
  useWheelZoom(containerRef, apply);
  const pointerHandlers = usePointerHandlers(apply, onTap, options);

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      const action = keyAction(e.key);
      if (!action || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      apply((vp) => action(vp, centre, fitted));
      if (e.key === "0") touched.current = false;
    },
    [apply, centre, fitted],
  );

  const fit = useCallback(() => {
    touched.current = false;
    setViewport(fitted);
  }, [fitted]);

  return {
    containerRef,
    size,
    viewport,
    handlers: useMemo(() => ({ ...pointerHandlers, onKeyDown }), [pointerHandlers, onKeyDown]),
    fit,
    zoomIn: useCallback(() => apply((vp) => zoomAt(vp, ZOOM_STEP, centre)), [apply, centre]),
    zoomOut: useCallback(() => apply((vp) => zoomAt(vp, 1 / ZOOM_STEP, centre)), [apply, centre]),
    zoomToBox: useCallback((box: MmBox) => apply(() => focusViewport(box, size)), [apply, size]),
  };
}
