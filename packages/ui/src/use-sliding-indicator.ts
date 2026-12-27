"use client";
/** useSlidingIndicator: measures the active child of a row so an indicator can slide under it (Tabs, SegmentedControl). */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

/** Where the indicator sits, measured from the inline-start edge of its container. */
export interface IndicatorBox {
  /** Distance from the inline-start edge, in px, already signed for the reading direction (negative in RTL). */
  readonly offset: number;
  /** Width of the active item in px; 0 before layout. */
  readonly width: number;
  /** False until the first measurement, so the first paint can skip the transition. */
  readonly ready: boolean;
}

const EMPTY: IndicatorBox = { offset: 0, width: 0, ready: false };

/**
 * Computes the indicator box from two rectangles (pure, so it is unit tested without a browser).
 *
 * @param container - Rectangle of the row.
 * @param active - Rectangle of the active item.
 * @param rtl - Whether the row reads right to left.
 * @returns The measured box (`ready` is true).
 */
export function measureIndicator(
  container: Pick<DOMRect, "left" | "right">,
  active: Pick<DOMRect, "left" | "right" | "width">,
  rtl: boolean,
): IndicatorBox {
  return {
    offset: rtl ? active.right - container.right : active.left - container.left,
    width: active.width,
    ready: true,
  };
}

/**
 * Measures the element matching `activeSelector` inside `containerRef`, and again when the container
 * resizes, the value changes or fonts finish loading.
 *
 * @param containerRef - Ref of the row that holds the items.
 * @param activeSelector - CSS selector of the active item inside the row.
 * @param value - The active value; a change re-measures.
 * @returns The offset and width to give the indicator.
 */
export function useSlidingIndicator(
  containerRef: RefObject<HTMLElement | null>,
  activeSelector: string,
  value: string,
): IndicatorBox {
  const [box, setBox] = useState<IndicatorBox>(EMPTY);
  const measure = useCallback((): void => {
    const container = containerRef.current;
    const active = container?.querySelector<HTMLElement>(activeSelector);
    if (!container || !active) return;
    const rtl = getComputedStyle(container).direction === "rtl";
    const next = measureIndicator(container.getBoundingClientRect(), active.getBoundingClientRect(), rtl);
    setBox((prev) => (prev.ready && prev.offset === next.offset && prev.width === next.width ? prev : next));
  }, [containerRef, activeSelector]);
  useLayoutEffect(measure, [measure, value]);
  const observed = useRef(false);
  useEffect(() => {
    const container = containerRef.current;
    if (!container || observed.current) return undefined;
    observed.current = true;
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    observer?.observe(container);
    void document.fonts?.ready.then(measure);
    return () => {
      observer?.disconnect();
      observed.current = false;
    };
  }, [containerRef, measure]);
  return box;
}

/**
 * Inline style for the indicator span (transform only moves it; width is set, not animated).
 *
 * @param box - The measured box.
 * @returns Style props for an absolutely positioned span.
 */
export function indicatorStyle(box: IndicatorBox): { transform: string; width: number; transition?: "none" } {
  return {
    transform: `translateX(${box.offset}px)`,
    width: box.width,
    ...(box.ready ? {} : { transition: "none" as const }),
  };
}
