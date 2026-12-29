"use client";
/** Reads the chosen node and its place to a screen reader a moment after it stopped moving. */
import { pieceToCanvas } from "@tafsila/pattern-document";
import type { PatternDocument } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { cmText } from "../../model/cm-text";
import type { Selection } from "../../model/types";

/**
 * Renders the announcement.
 *
 * @param props - Component props.
 * @param props.doc - The document.
 * @param props.selection - What is chosen.
 * @returns A status region that only screen readers see.
 */
export function CanvasAnnouncer({
  doc,
  selection,
}: Readonly<{ doc: PatternDocument; selection: Selection | null }>): ReactElement {
  const t = useTranslations("patternEditor.canvas");
  const piece = doc.pieces.find((p) => p.id === selection?.pieceId);
  const index = piece?.nodes.findIndex((n) => n.id === selection?.nodeId) ?? -1;
  const place = piece && index >= 0 ? pieceToCanvas(piece.placement, piece.nodes[index]!.at) : null;
  const text = place
    ? t("node", {
        index: index + 1,
        total: piece!.nodes.length,
        x: cmText(place.x),
        y: cmText(place.y),
      })
    : "";
  return (
    <p role="status" className="sr-only">
      {useDebouncedValue(text)}
    </p>
  );
}
