"use client";
/** Reads the chosen node, or the last point drawn, and its place to a screen reader a moment after it stopped moving. */
import { pieceToCanvas } from "@tafsila/pattern-document";
import type { PatternDocument, Point } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { cmText } from "../../model/cm-text";
import { holderOf } from "../../model/node-holder";
import type { Sketch } from "../../model/sketch";
import type { Selection } from "../../model/types";

/** A point with its number. */
interface NumberedPlace {
  /** From 1. */
  readonly index: number;
  /** How many there are. */
  readonly total: number;
  /** Its place on the canvas. */
  readonly at: Point;
}

/** Props of {@link CanvasAnnouncer}. */
interface CanvasAnnouncerProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** What is chosen. */
  readonly selection: Selection | null;
  /** What is being drawn. */
  readonly sketch: Sketch | null;
}

/**
 * The cross of the keyboard, or the last point drawn.
 *
 * @param sketch - What is drawn.
 * @returns The point, or null when nothing is drawn.
 */
function sketchPlace({ points, hover }: Sketch): NumberedPlace | null {
  const count = points.length;
  if (hover?.isByKey) return { index: count + 1, total: count + 1, at: hover.at };
  const last = points.at(-1);
  return last ? { index: count, total: count, at: last.at } : null;
}

/**
 * Finds the point to read.
 *
 * @param props - The document, what is chosen and what is drawn.
 * @returns The point being drawn, else the chosen node, or null when there is nothing to say.
 */
function placeToRead({ doc, selection, sketch }: CanvasAnnouncerProps): NumberedPlace | null {
  const drawn = sketch && sketchPlace(sketch);
  if (drawn) return drawn;
  const holder = holderOf(doc, selection);
  const index = holder?.nodes.findIndex((n) => n.id === selection?.nodeId) ?? -1;
  if (!holder || index < 0) return null;
  const { nodes, placement } = holder;
  return { index: index + 1, total: nodes.length, at: pieceToCanvas(placement, nodes[index]!.at) };
}

/**
 * Renders the announcement.
 *
 * @param props - The document, what is chosen and what is drawn.
 * @returns A status region that only screen readers see.
 */
export function CanvasAnnouncer(props: Readonly<CanvasAnnouncerProps>): ReactElement {
  const t = useTranslations("patternEditor.canvas");
  const place = placeToRead(props);
  const text = place
    ? t("node", { index: place.index, total: place.total, x: cmText(place.at.x), y: cmText(place.at.y) })
    : "";
  return (
    <p role="status" className="sr-only">
      {useDebouncedValue(text)}
    </p>
  );
}
