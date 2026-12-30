"use client";
/** The drawing board: the grid, the pieces, the signs of the node tool, the rulers and the zoom buttons (FR-EDIT-01). */
import { hiddenPieces } from "@tafsila/pattern-document";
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
  type PointerEvent,
  type ReactElement,
  type RefObject,
} from "react";
import { useViewportGestures, type PxPoint, type Viewport } from "@/shared/viewport";
import { useCanvasDrag } from "./hooks/use-canvas-drag";
import { useCanvasTap } from "./hooks/use-canvas-tap";
import { useEditorStore } from "./hooks/use-editor-store";
import { useRulerDrag } from "./hooks/use-ruler-drag";
import { useSketchGestures, type SketchGestures } from "./hooks/use-sketch-gestures";
import { boxOf } from "./model/boxes";
import { guideIdAt } from "./model/press-target";
import { shortcutOf } from "./model/shortcuts";
import type { CanvasHandle } from "./model/types";
import { CanvasAnnouncer } from "./components/canvas/CanvasAnnouncer";
import { CanvasControls, CursorReadout } from "./components/canvas/CanvasControls";
import { CanvasOverlay } from "./components/canvas/CanvasOverlay";
import { GridLines, Rulers } from "./components/canvas/CanvasGuides";
import { GuideInput } from "./components/canvas/GuideLayer";
import { LineLayer } from "./components/canvas/LineLayer";
import { PieceDrawing } from "./components/canvas/PieceDrawing";

/** Digits of the zoom written in `data-zoom`. */
const ZOOM_DIGITS = 4;
/** Digits of the pan written in `data-tx` and `data-ty`. */
const PAN_DIGITS = 1;

/** Props of {@link EditorCanvas}. */
interface EditorCanvasProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** Whether there is room for the rulers. */
  readonly hasRulers: boolean;
  /** Handles a key; returns true when it used it, else the key moves the view. */
  readonly onKey: (e: KeyboardEvent<HTMLElement>) => boolean;
}

/**
 * What is on screen: the document as a drag shows it, and its pieces that are not hidden.
 *
 * @param doc - The document.
 * @returns Both.
 */
function useShown(doc: PatternDocument): {
  readonly shown: PatternDocument;
  readonly pieces: readonly DocumentPiece[];
} {
  const shown = useEditorStore((state) => state.draft?.doc) ?? doc;
  const hidden = useEditorStore((state) => state.hidden);
  const gone = hiddenPieces(shown, hidden);
  return { shown, pieces: shown.pieces.filter((piece) => !gone.includes(piece)) };
}

/** What the canvas does with the pointer and the keys. */
interface CanvasGestures {
  /** The view and its gestures. */
  readonly gestures: ReturnType<typeof useViewportGestures>;
  /** The current view, for handlers outside the canvas. */
  readonly viewport: RefObject<Viewport>;
  /** The presses and the pointer while something is drawn. */
  readonly sketch: SketchGestures;
  /** Follows the pointer before any other handler: whether Shift is held, and the next point of a drawing. */
  readonly onPointer: (e: PointerEvent<HTMLElement>) => void;
  /** Ends a line, asks for the place of a guide, or adds a node. */
  readonly onDoubleClick: (e: MouseEvent<HTMLElement>) => void;
}

/**
 * Ends what is drawn after a double click. A double click that closed a shape has set the first point of the next one:
 * it is taken back.
 *
 * @returns False when no drawing tool is on.
 */
function endSketch(): boolean {
  const { sketch, finishSketch, stepBack } = useEditorStore.getState();
  if (!sketch) return false;
  if (sketch.points.length > 1) finishSketch();
  else stepBack();
  return true;
}

/**
 * The view, its gestures and the presses that edit.
 *
 * @param doc - The document.
 * @param onEditGuide - Asks for the place of a guide.
 * @returns The gestures and handlers.
 */
function useCanvasGestures(doc: PatternDocument, onEditGuide: (guideId: string) => void): CanvasGestures {
  // The first box stays, so the view does not jump while pieces move.
  const [firstBox] = useState(() => boxOf(doc.pieces, useEditorStore.getState().drawings));
  const viewport = useRef<Viewport>({ zoom: 1, tx: 0, ty: 0 });
  const shift = useRef(false);
  const sketch = useSketchGestures(viewport, shift);
  const drag = useCanvasDrag(viewport, shift);
  const { onTap, insertAt } = useCanvasTap(viewport);
  const gestures = useViewportGestures(
    firstBox,
    (target, at, pointerType) => {
      if (!sketch.tap({ at, pointerType })) onTap(target, at, pointerType);
    },
    { panWith: "aux", claim: (press) => sketch.claim(press) ?? drag(press) },
  );
  viewport.current = gestures.viewport;
  return {
    gestures,
    viewport,
    sketch,
    onPointer(e) {
      shift.current = e.shiftKey;
      // A press has its own steps, and a finger that is not down has no place.
      if (e.type === "pointermove" && e.buttons === 0 && e.pointerType !== "touch")
        sketch.hover({ at: placeIn(e), pointerType: e.pointerType });
    },
    onDoubleClick(e) {
      if (endSketch()) return;
      // The canvas captured the pointer, so the event does not name what is under it.
      const guideId = guideIdAt(document.elementFromPoint(e.clientX, e.clientY));
      if (guideId === undefined) insertAt(placeIn(e));
      else onEditGuide(guideId);
    },
  };
}

/**
 * The place of an event in pixels of the canvas.
 *
 * @param e - The event of the canvas.
 * @returns The place.
 */
function placeIn(e: MouseEvent<HTMLElement>): PxPoint {
  const { left, top } = e.currentTarget.getBoundingClientRect();
  return { x: e.clientX - left, y: e.clientY - top };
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
 * The pieces with what is chosen.
 *
 * @param props - Component props.
 * @param props.pieces - The pieces on screen.
 * @returns One drawing per piece.
 */
function PieceLayer({ pieces }: Readonly<{ pieces: readonly DocumentPiece[] }>): ReactElement {
  const { drawings, selection, hiddenLines } = useEditorStore();
  return (
    <>
      {pieces.map((piece) => {
        const isSelected = selection?.pieceId === piece.id;
        return (
          <PieceDrawing
            key={piece.id}
            piece={piece}
            drawing={drawings[piece.id]}
            isSelected={isSelected}
            edgeId={isSelected ? selection.edgeId : undefined}
            hiddenLines={hiddenLines}
          />
        );
      })}
    </>
  );
}

/**
 * The field over a guide whose place is asked for.
 *
 * @param props - Component props.
 * @param props.doc - The document.
 * @param props.guideId - The guide, or null.
 * @param props.viewport - The view.
 * @param props.onClose - Closes the field.
 * @returns The field, or nothing.
 */
function GuideField({
  doc,
  guideId,
  viewport,
  onClose,
}: Readonly<{
  doc: PatternDocument;
  guideId: string | null;
  viewport: Viewport;
  onClose: () => void;
}>): ReactElement | null {
  const guide = doc.guides.find((g) => g.id === guideId);
  if (!guide) return null;
  const { run } = useEditorStore.getState();
  return (
    <GuideInput
      key={guide.id}
      guide={guide}
      viewport={viewport}
      onChange={(atMm) => run({ type: "move-guide", payload: { guideId: guide.id, atMm } })}
      onClose={onClose}
    />
  );
}

/**
 * What is drawn on the board: the grid, the pieces, the lines and the signs over them.
 *
 * @param props - The document on screen and the view.
 * @returns The drawing.
 */
function Drawing(props: Readonly<ComponentProps<typeof CanvasOverlay>>): ReactElement {
  const { doc, pieces, viewport, size } = props;
  const isGridOn = useEditorStore((state) => state.isGridOn);
  const lineId = useEditorStore((state) => state.selection?.lineId);
  return (
    <svg className="absolute inset-0 size-full">
      {isGridOn ? <GridLines viewport={viewport} size={size} /> : null}
      <g transform={`translate(${viewport.tx} ${viewport.ty}) scale(${viewport.zoom})`} aria-hidden="true">
        <PieceLayer pieces={pieces} />
        <LineLayer doc={doc} pieces={pieces} selectedId={lineId} />
      </g>
      <CanvasOverlay {...props} />
    </svg>
  );
}

/**
 * Offers a key to the drawing, then to the editor, then to the view.
 *
 * @param canvas - The gestures.
 * @param handle - What moves the view.
 * @param onKey - Runs an edit; false when the key is not one.
 * @returns The key handler of the canvas.
 */
function keyHandler(
  { sketch, gestures }: CanvasGestures,
  handle: CanvasHandle,
  onKey: EditorCanvasProps["onKey"],
): (e: KeyboardEvent<HTMLElement>) => void {
  return (e) => {
    const action = shortcutOf(e.nativeEvent);
    if (action && sketch.key(action, gestures.size)) return e.preventDefault();
    if (onKey(e)) return;
    // Zero shows every piece where it is now, not where it was at first.
    if (e.key === "0" && !e.ctrlKey && !e.metaKey) handle.fitAll();
    else gestures.handlers.onKeyDown(e);
  };
}

/** Where the canvas starts when it has rulers. */
const AFTER_RULERS = "start-5 top-5";
/** Look of the drawing surface. */
const SURFACE_CLASSES =
  "absolute inset-0 touch-none select-none overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

/**
 * Draws the document. The board is `dir="ltr"` and never mirrors, so a pattern reads the same in Arabic and English.
 *
 * @param props - The document and the room there is.
 * @param ref - Gives {@link CanvasHandle}.
 * @returns The board.
 */
export const EditorCanvas = forwardRef<CanvasHandle, EditorCanvasProps>(function EditorCanvas(
  { doc, hasRulers, onKey },
  ref,
): ReactElement {
  const t = useTranslations("patternEditor.canvas");
  const [guideId, setGuideId] = useState<string | null>(null);
  const canvas = useCanvasGestures(doc, setGuideId);
  const { shown, pieces } = useShown(doc);
  const { selection, sketch, areGuidesOn } = useEditorStore();
  const { viewport, size, containerRef, handlers } = canvas.gestures;
  const pullGuide = useRulerDrag(containerRef, canvas.viewport);
  const handle = canvasHandle(canvas.gestures, doc);
  useImperativeHandle(ref, () => handle);
  const onKeyDown = keyHandler(canvas, handle, onKey);
  const offset = hasRulers ? AFTER_RULERS : "";
  return (
    <div dir="ltr" className="relative min-h-0 min-w-0 flex-1 bg-draw-canvas">
      <div
        ref={containerRef}
        role="group"
        tabIndex={0}
        aria-label={t("label")}
        aria-describedby="editor-canvas-hint"
        data-testid="editor-canvas"
        data-zoom={viewport.zoom.toFixed(ZOOM_DIGITS)}
        data-tx={viewport.tx.toFixed(PAN_DIGITS)}
        data-ty={viewport.ty.toFixed(PAN_DIGITS)}
        className={`${SURFACE_CLASSES} ${offset} ${sketch ? "cursor-crosshair" : ""}`}
        {...handlers}
        onPointerDownCapture={canvas.onPointer}
        onPointerMoveCapture={canvas.onPointer}
        onPointerLeave={() => canvas.sketch.hover(null)}
        onKeyDown={onKeyDown}
        onDoubleClick={canvas.onDoubleClick}
      >
        <Drawing {...{ doc: shown, pieces, viewport, size }} onEditGuide={setGuideId} />
      </div>
      <div className={`pointer-events-none absolute inset-0 *:pointer-events-auto ${offset}`}>
        <GuideField doc={doc} guideId={guideId} viewport={viewport} onClose={() => setGuideId(null)} />
      </div>
      {hasRulers ? (
        <Rulers
          viewport={viewport}
          size={size}
          guides={areGuidesOn ? shown.guides : []}
          pullGuide={pullGuide}
        />
      ) : null}
      <p id="editor-canvas-hint" className="sr-only">
        {t(sketch ? "drawHint" : "hint")}
      </p>
      <CanvasAnnouncer doc={doc} selection={selection} sketch={sketch} />
      <CursorReadout surfaceRef={containerRef} viewport={viewport} />
      <CanvasControls zoom={viewport.zoom} {...handle} />
    </div>
  );
});
