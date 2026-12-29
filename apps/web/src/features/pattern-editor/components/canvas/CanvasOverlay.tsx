"use client";
/** Everything drawn above the pieces in screen pixels: nodes, handles, lengths and the snap sign (issue #550). */
import type { LoneScenePiece } from "@tafsila/engine/viewer";
import type { Snap } from "@tafsila/pattern-document";
import type { DocumentPiece } from "@tafsila/schemas";
import type { ReactElement } from "react";
import type { Viewport } from "@/shared/viewport";
import { liveLengths } from "../../model/live-lengths";
import type { EditorTool, Selection } from "../../model/types";
import { LengthLabels, SnapIndicator } from "./DragMarks";
import { NodeLayer } from "./NodeLayer";

/** Props of {@link CanvasOverlay}. */
interface CanvasOverlayProps {
  /** The pieces on screen. */
  readonly pieces: readonly DocumentPiece[];
  /** The view. */
  readonly viewport: Viewport;
  /** Whether the drawing can be changed. */
  readonly canEdit: boolean;
  /** What is chosen. */
  readonly selection: Selection | null;
  /** The finished drawing of the chosen piece. */
  readonly drawing: LoneScenePiece | undefined;
  /** The tool in use. */
  readonly tool: EditorTool;
  /** The snap of the running drag. */
  readonly snap: Snap | null | undefined;
  /** Called when a node gets the keyboard focus. */
  readonly onFocusNode: (nodeId: string) => void;
}

/**
 * Renders the signs of the chosen piece.
 *
 * @param props - The pieces, the view and what is allowed.
 * @returns The signs, or nothing when no piece is chosen.
 */
export function CanvasOverlay({
  pieces,
  viewport,
  canEdit,
  selection,
  drawing,
  tool,
  snap,
  onFocusNode,
}: Readonly<CanvasOverlayProps>): ReactElement | null {
  const piece = pieces.find((p) => p.id === selection?.pieceId);
  if (!piece || !drawing || !selection) return null;
  return (
    <>
      {canEdit ? (
        <NodeLayer
          piece={piece}
          nodeId={selection.nodeId}
          viewport={viewport}
          isActive={tool === "nodes"}
          onFocusNode={onFocusNode}
        />
      ) : null}
      <LengthLabels lengths={liveLengths(piece, drawing, selection)} viewport={viewport} />
      {snap ? <SnapIndicator snap={snap} viewport={viewport} /> : null}
    </>
  );
}
