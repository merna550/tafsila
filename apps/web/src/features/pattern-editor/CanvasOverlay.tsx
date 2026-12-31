"use client";
/** Everything drawn above the pieces in screen pixels: guides, nodes, handles, lengths, the snap sign and what is being drawn (issues #550, #552). */
import type { LoneScenePiece } from "@tafsila/engine/viewer";
import { pieceMiddle } from "@tafsila/pattern-document";
import type { DocumentPiece, PatternDocument } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { PxSize, Viewport } from "@/shared/viewport";
import { useEditorStore } from "./hooks/use-editor-store";
import { toScreen } from "./model/hit-test";
import { edgeLength, sideLengths, type LiveLength } from "./model/live-lengths";
import { holderOf, type NodeHolder, selectionOf } from "./model/node-holder";
import { shownDegrees } from "./model/sketch";
import type { Selection } from "./model/types";
import { CanvasText, LengthLabels, SnapIndicator } from "./components/canvas/DragMarks";
import { GuideLayer } from "./components/canvas/GuideLayer";
import { NodeLayer } from "./components/canvas/NodeLayer";
import { SketchLayer } from "./components/canvas/SketchLayer";

/** Props of {@link CanvasOverlay}. */
interface CanvasOverlayProps {
  /** The document as it is on screen. */
  readonly doc: PatternDocument;
  /** The pieces on screen. */
  readonly pieces: readonly DocumentPiece[];
  /** The view. */
  readonly viewport: Viewport;
  /** Size of the canvas. */
  readonly size: PxSize;
  /** Asks for the exact place of a guide. */
  readonly onEditGuide: (guideId: string) => void;
}

/**
 * The lengths to show: the chosen edge, or the sides at the chosen node.
 *
 * @param holder - The chosen piece or line.
 * @param selection - What is chosen.
 * @param piece - The chosen piece, if it is one.
 * @param drawing - Its finished drawing.
 * @returns Zero, one or two lengths.
 */
function lengthsOf(
  holder: NodeHolder,
  { nodeId, edgeId }: Selection,
  piece: DocumentPiece | undefined,
  drawing: LoneScenePiece | undefined,
): LiveLength[] {
  if (edgeId !== undefined) return piece && drawing ? edgeLength(piece, drawing, edgeId) : [];
  return nodeId === undefined ? [] : sideLengths(holder, nodeId);
}

/**
 * The angle of the chosen piece, in its middle, while it can be turned.
 *
 * @param props - Component props.
 * @param props.piece - The piece.
 * @param props.viewport - The view.
 * @returns The text.
 */
function TurnLabel({
  piece,
  viewport,
}: Readonly<{ piece: DocumentPiece; viewport: Viewport }>): ReactElement {
  const t = useTranslations("patternEditor.draw");
  const angle = t("angleValue", { value: shownDegrees(piece.placement.rotationDeg) });
  return (
    <g data-testid="turn-label">
      <CanvasText at={toScreen(viewport, pieceMiddle(piece))} text={angle} />
    </g>
  );
}

/**
 * The guides, when they are shown. Only the select tool moves them, so they never catch a press of another tool.
 *
 * @param props - The document on screen and the view.
 * @returns The guides, or nothing.
 */
function Guides({
  doc,
  viewport,
  size,
  onEditGuide,
}: Readonly<Omit<CanvasOverlayProps, "pieces">>): ReactElement | null {
  const { selection, tool, draft, sketch, select, areGuidesOn, areGuidesLocked } = useEditorStore();
  if (!areGuidesOn) return null;
  const snap = draft?.snap ?? sketch?.hover?.snap;
  return (
    <GuideLayer
      guides={doc.guides}
      viewport={viewport}
      size={size}
      selectedId={selection?.guideId}
      snappedId={snap?.guideId}
      isActive={tool === "select" && !areGuidesLocked}
      onFocus={(guideId) => select({ guideId })}
      onEdit={onEditGuide}
    />
  );
}

/**
 * The nodes, lengths and angle of the chosen piece or line.
 *
 * @param props - The document on screen, its pieces and the view.
 * @returns The signs, or nothing.
 */
function ChosenSigns({
  doc,
  pieces,
  viewport,
}: Readonly<Pick<CanvasOverlayProps, "doc" | "pieces" | "viewport">>): ReactElement | null {
  const { selection, drawings, tool, select } = useEditorStore();
  const holder = holderOf(doc, selection);
  const piece = pieces.find((p) => p.id === selection?.pieceId);
  // A piece that is hidden with its layer has no signs either.
  if (!selection || !holder || ("pieceId" in holder.target && !piece)) return null;
  return (
    <>
      <NodeLayer
        holder={holder}
        nodeId={selection.nodeId}
        viewport={viewport}
        isActive={tool === "nodes"}
        onFocusNode={(nodeId) => select(selectionOf(holder.target, nodeId))}
      />
      <LengthLabels
        lengths={lengthsOf(holder, selection, piece, drawings[piece?.id ?? ""])}
        viewport={viewport}
      />
      {piece && tool === "rotate" ? <TurnLabel piece={piece} viewport={viewport} /> : null}
    </>
  );
}

/**
 * Renders the signs.
 *
 * @param props - The document on screen and the view.
 * @returns The signs.
 */
export function CanvasOverlay({ pieces, ...props }: Readonly<CanvasOverlayProps>): ReactElement {
  const { doc, viewport, size } = props;
  const snap = useEditorStore((state) => state.draft?.snap);
  const sketch = useEditorStore((state) => state.sketch);
  return (
    <>
      <Guides {...props} />
      <ChosenSigns doc={doc} pieces={pieces} viewport={viewport} />
      {snap ? <SnapIndicator snap={snap} viewport={viewport} /> : null}
      {sketch ? <SketchLayer sketch={sketch} viewport={viewport} widthPx={size.width} /> : null}
    </>
  );
}
