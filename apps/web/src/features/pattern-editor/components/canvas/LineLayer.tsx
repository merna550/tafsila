"use client";
/** The open lines of a document: internal lines on their piece, construction lines on the canvas (FR-EDIT-06). */
import { pathData } from "@tafsila/engine/viewer";
import { isLayerHidden, nodesToOpenPath } from "@tafsila/pattern-document";
import type { DocumentLine, DocumentPiece, PatternDocument } from "@tafsila/schemas";
import { memo, type ReactElement } from "react";
import { PatternLine, SCREEN_STROKE } from "./PieceDrawing";

/** Width of the invisible band that catches a press, in screen pixels. */
const HIT_PX = 16;
/** Width of the band behind a chosen line, in screen pixels. */
const CHOSEN_PX = 5;

/** Props of {@link LineLayer}. */
interface LineLayerProps {
  /** The document as it is on screen. */
  readonly doc: PatternDocument;
  /** The pieces on screen; the lines of a hidden piece are hidden too. */
  readonly pieces: readonly DocumentPiece[];
  /** The chosen line. */
  readonly selectedId: string | undefined;
}

/**
 * One line in its own style, with a band behind it when it is chosen.
 *
 * @param props - Component props.
 * @param props.line - The line.
 * @param props.piece - Its piece, for an internal line.
 * @param props.isSelected - Whether it is chosen.
 * @returns The line, carrying `data-line-id`.
 */
const DrawnLine = memo(function DrawnLine({
  line,
  piece,
  isSelected,
}: Readonly<{ line: DocumentLine; piece: DocumentPiece | undefined; isSelected: boolean }>): ReactElement {
  const d = pathData(nodesToOpenPath(line.nodes), false);
  const place = piece?.placement;
  return (
    <g
      transform={place ? `translate(${place.x} ${place.y}) rotate(${place.rotationDeg})` : undefined}
      data-line-id={line.id}
      data-selected={isSelected || undefined}
    >
      <path
        d={d}
        strokeWidth={isSelected ? CHOSEN_PX : HIT_PX}
        strokeLinecap="round"
        className={`fill-none ${isSelected ? "stroke-primary" : "stroke-transparent"}`}
        style={SCREEN_STROKE}
      />
      <PatternLine kind="construction" d={d} />
    </g>
  );
});

/**
 * Draws the visible lines.
 *
 * @param props - The document, the pieces on screen and what is chosen.
 * @returns One group per line.
 */
export function LineLayer({ doc, pieces, selectedId }: Readonly<LineLayerProps>): ReactElement {
  const shown = doc.lines.flatMap((line) => {
    const piece = pieces.find((p) => p.id === line.pieceId);
    const isHidden = isLayerHidden(doc, line.layerId) || (line.pieceId !== undefined && !piece);
    return isHidden ? [] : [{ line, piece }];
  });
  return (
    <>
      {shown.map(({ line, piece }) => (
        <DrawnLine key={line.id} line={line} piece={piece} isSelected={line.id === selectedId} />
      ))}
    </>
  );
}
