"use client";
/** The drawing board: the grid, the pieces, the signs of the node tool, the rulers and the zoom buttons (FR-EDIT-01). */
import type { DocumentPiece, PatternDocument } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
} from "react";
import { useViewportGestures, type Viewport } from "@/shared/viewport";
import { useCanvasDrag } from "./hooks/use-canvas-drag";
import { useCanvasTap } from "./hooks/use-canvas-tap";
import { useEditorStore } from "./hooks/use-editor-store";
import { boxOf } from "./model/boxes";
import { shownPieces } from "./model/editor-state";
import type { CanvasHandle } from "./model/types";
import { CanvasAnnouncer } from "./components/canvas/CanvasAnnouncer";
import { CanvasControls, CursorReadout } from "./components/canvas/CanvasControls";
import { CanvasOverlay } from "./components/canvas/CanvasOverlay";
import { GridLines, Rulers } from "./components/canvas/CanvasGuides";
import { PieceDrawing } from "./components/canvas/PieceDrawing";

/** Digits of the zoom written in `data-zoom`. */
const ZOOM_DIGITS = 4;
/** Digits of the pan written in `data-tx` and `data-ty`. */
const PAN_DIGITS = 1;

/** Props of {@link EditorCanvas}. */
interface EditorCanvasProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** Whether the drawing can be changed. */
  readonly canEdit: boolean;
  /** Handles a key; returns true when it used it, else the key moves the view. */
  readonly onKey: (e: KeyboardEvent<HTMLElement>) => boolean;
}

/**
 * The pieces on screen: hidden ones left out, and the one under a drag as it is now.
 *
 * @param doc - The document.
 * @returns The pieces in drawing order.
 */
function useShownPieces(doc: PatternDocument): readonly DocumentPiece[] {
  const draft = useEditorStore((state) => state.draft);
  const hidden = useEditorStore((state) => state.hidden);
  return shownPieces(doc, draft).filter((piece) => !hidden.has(piece.id));
}

/**
 * The view, its gestures and the presses that edit.
 *
 * @param doc - The document.
 * @param canEdit - Whether the drawing can be changed.
 * @returns The gestures, and the handler of a double click.
 */
function useCanvasGestures(
  doc: PatternDocument,
  canEdit: boolean,
): {
  readonly gestures: ReturnType<typeof useViewportGestures>;
  readonly onDoubleClick: (e: MouseEvent<HTMLElement>) => void;
} {
  // The first box stays, so the view does not jump while pieces move.
  const [firstBox] = useState(() => boxOf(doc.pieces, useEditorStore.getState().drawings));
  const viewport = useRef<Viewport>({ zoom: 1, tx: 0, ty: 0 });
  const claim = useCanvasDrag(viewport, canEdit);
  const { onTap, insertAt } = useCanvasTap(viewport);
  const gestures = useViewportGestures(firstBox, onTap, { panWith: canEdit ? "aux" : "any", claim });
  viewport.current = gestures.viewport;
  return {
    gestures,
    onDoubleClick(e) {
      const { left, top } = e.currentTarget.getBoundingClientRect();
      if (canEdit) insertAt({ x: e.clientX - left, y: e.clientY - top });
    },
  };
}

/**
 * The menu handle of the canvas.
 *
 * @param g - The gestures.
 * @param doc - The document.
 * @returns The functions of {@link CanvasHandle}.
 */
function canvasHandle(g: ReturnType<typeof useViewportGestures>, doc: PatternDocument): CanvasHandle {
  /**
   * Shows some pieces.
   *
   * @param pieces - The pieces.
   * @returns Nothing.
   */
  const frame = (pieces: readonly DocumentPiece[]): void =>
    g.zoomToBox(boxOf(pieces, useEditorStore.getState().drawings));
  return {
    zoomIn: g.zoomIn,
    zoomOut: g.zoomOut,
    fitAll: () => frame(doc.pieces),
    fitPieces: (ids) => frame(doc.pieces.filter((piece) => ids.includes(piece.id))),
  };
}

/**
 * The signs over the pieces, joined with the state of the editor.
 *
 * @param props - The pieces, the view and what is allowed.
 * @returns The signs.
 */
function Overlay(
  props: Readonly<Pick<ComponentProps<typeof CanvasOverlay>, "pieces" | "viewport" | "canEdit">>,
): ReactElement {
  const { selection, drawings, tool, draft, select } = useEditorStore();
  const pieceId = selection?.pieceId;
  return (
    <CanvasOverlay
      {...props}
      selection={selection}
      drawing={drawings[pieceId ?? ""]}
      tool={tool}
      snap={draft?.snap}
      onFocusNode={(nodeId) => {
        if (pieceId !== undefined) select({ pieceId, nodeId });
      }}
    />
  );
}

/**
 * The pieces with what is chosen.
 *
 * @param props - Component props.
 * @param props.pieces - The pieces on screen.
 * @returns One drawing per piece.
 */
function PieceLayer({ pieces }: Readonly<{ pieces: readonly DocumentPiece[] }>): ReactElement {
  const drawings = useEditorStore((state) => state.drawings);
  const selection = useEditorStore((state) => state.selection);
  return (
    <>
      {pieces.map((piece) => {
        const drawing = drawings[piece.id];
        const isSelected = selection?.pieceId === piece.id;
        return drawing ? (
          <PieceDrawing
            key={piece.id}
            piece={piece}
            drawing={drawing}
            isSelected={isSelected}
            edgeId={isSelected ? selection.edgeId : undefined}
          />
        ) : null;
      })}
    </>
  );
}

/**
 * Draws the document. The board is `dir="ltr"` and never mirrors, so a pattern reads the same in Arabic and English.
 *
 * @param props - The document and what is allowed.
 * @param ref - Gives {@link CanvasHandle}.
 * @returns The board.
 */
export const EditorCanvas = forwardRef<CanvasHandle, EditorCanvasProps>(function EditorCanvas(
  { doc, canEdit, onKey },
  ref,
): ReactElement {
  const t = useTranslations("patternEditor.canvas");
  const { gestures: g, onDoubleClick } = useCanvasGestures(doc, canEdit);
  const pieces = useShownPieces(doc);
  const isGridOn = useEditorStore((state) => state.isGridOn);
  const selection = useEditorStore((state) => state.selection);
  const { viewport, size } = g;
  useImperativeHandle(ref, () => canvasHandle(g, doc));
  return (
    <div dir="ltr" className="relative min-h-0 min-w-0 flex-1 bg-draw-canvas">
      <div
        ref={g.containerRef}
        role="group"
        tabIndex={0}
        aria-label={t("label")}
        aria-describedby="editor-canvas-hint"
        data-testid="editor-canvas"
        data-zoom={viewport.zoom.toFixed(ZOOM_DIGITS)}
        data-tx={viewport.tx.toFixed(PAN_DIGITS)}
        data-ty={viewport.ty.toFixed(PAN_DIGITS)}
        className="absolute inset-0 start-5 top-5 touch-none select-none overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        {...g.handlers}
        onKeyDown={(e) => {
          if (onKey(e)) return;
          // Zero shows every piece where it is now, not where it was at first.
          if (e.key === "0" && !e.ctrlKey && !e.metaKey) canvasHandle(g, doc).fitAll();
          else g.handlers.onKeyDown(e);
        }}
        onDoubleClick={onDoubleClick}
      >
        <svg className="absolute inset-0 size-full">
          {isGridOn ? <GridLines viewport={viewport} size={size} /> : null}
          <g
            transform={`translate(${viewport.tx} ${viewport.ty}) scale(${viewport.zoom})`}
            aria-hidden="true"
          >
            <PieceLayer pieces={pieces} />
          </g>
          <Overlay pieces={pieces} viewport={viewport} canEdit={canEdit} />
        </svg>
      </div>
      <Rulers viewport={viewport} size={size} />
      <p id="editor-canvas-hint" className="sr-only">
        {t("hint")}
      </p>
      <CanvasAnnouncer doc={doc} selection={selection} />
      <CursorReadout surfaceRef={g.containerRef} viewport={viewport} />
      <CanvasControls zoom={viewport.zoom} {...canvasHandle(g, doc)} />
    </div>
  );
});
