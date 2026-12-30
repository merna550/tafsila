"use client";
/** Hook that pulls a new guide out of a ruler (FR-EDIT-06). The rulers lie beside the canvas, so they have their own presses. */
import { freeId } from "@tafsila/pattern-document";
import type { DocumentGuide } from "@tafsila/schemas";
import { useRef, type PointerEvent, type RefObject } from "react";
import type { DragSession, PxPoint, Viewport } from "@/shared/viewport";
import { toCanvas } from "../model/hit-test";
import { draftSession } from "./use-canvas-drag";
import { useEditorStore } from "./use-editor-store";

/** The handlers of one ruler. */
export interface RulerHandlers {
  /** Starts the guide. */
  readonly onPointerDown: (e: PointerEvent<Element>) => void;
  /** Moves it. */
  readonly onPointerMove: (e: PointerEvent<Element>) => void;
  /** Leaves it where it is; back on the ruler it is dropped. */
  readonly onPointerUp: (e: PointerEvent<Element>) => void;
  /** Drops it. */
  readonly onPointerCancel: () => void;
}

/**
 * Gives the handlers of a ruler. The top ruler gives a level guide, the side ruler an upright one.
 *
 * @param surface - The canvas, whose corner is the start of both rulers.
 * @param viewport - The current view.
 * @returns A function from the axis of the guide to the handlers.
 */
export function useRulerDrag(
  surface: RefObject<HTMLElement | null>,
  viewport: RefObject<Viewport>,
): (axis: DocumentGuide["axis"]) => RulerHandlers {
  const pulled = useRef<{ readonly drag: DragSession; readonly guideId: string } | null>(null);
  /**
   * The pointer in pixels of the canvas; below zero over the ruler.
   *
   * @param e - The event.
   * @returns The place.
   */
  const placeOf = (e: PointerEvent<Element>): PxPoint => {
    const { left, top } = surface.current!.getBoundingClientRect();
    return { x: e.clientX - left, y: e.clientY - top };
  };
  /** Ends without a guide. */
  function drop(): void {
    pulled.current?.drag.cancel();
    pulled.current = null;
  }
  return (axis) => ({
    onPointerDown(e) {
      const { history, areGuidesOn, areGuidesLocked, toggle, refuse } = useEditorStore.getState();
      if (e.button !== 0 || !history || !surface.current) return;
      if (areGuidesLocked) return refuse("locked");
      // A guide that is pulled out must be seen.
      if (!areGuidesOn) toggle("areGuidesOn");
      e.currentTarget.setPointerCapture(e.pointerId);
      const doc = history.present;
      const guideId = freeId("guide", new Set(doc.guides.map((guide) => guide.id)));
      const drag = draftSession(
        doc,
        (at) => ({
          command: {
            type: "add-guide",
            payload: { guide: { id: guideId, axis, atMm: Math.round(toCanvas(viewport.current, at)[axis]) } },
          },
          snap: null,
        }),
        null,
      );
      pulled.current = { drag, guideId };
    },
    onPointerMove(e) {
      const at = placeOf(e);
      if (!pulled.current) return;
      if (at[axis] >= 0) pulled.current.drag.move(at);
      else useEditorStore.getState().setDraft(null);
    },
    onPointerUp(e) {
      if (placeOf(e)[axis] < 0) return drop();
      if (!pulled.current) return;
      const { drag, guideId } = pulled.current;
      drag.end();
      pulled.current = null;
      const { history, select } = useEditorStore.getState();
      if (history?.present.guides.some((guide) => guide.id === guideId)) select({ guideId });
    },
    onPointerCancel: drop,
  });
}
