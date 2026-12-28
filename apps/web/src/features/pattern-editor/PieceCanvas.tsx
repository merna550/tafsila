"use client";
/** The drawing: stitch line, cut line, nodes and handles of one piece. A drag changes the DOM through refs; the store changes once, on release. */
import {
  applyCommand,
  nodesToPath,
  pathData,
  toCssMatrix,
  type EditorCommand,
  type Matrix3,
} from "@tafsila/pattern-document";
import type { DocumentPiece, PatternDocument, Point } from "@tafsila/schemas";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, type KeyboardEvent, type PointerEvent, type ReactElement } from "react";
import type { EditorClient, FinishedView } from "@/shared/pattern-editor";
import { useViewportGestures } from "../pattern-viewer/components/use-viewport-gestures";
import { PHOTO } from "./sample-photo";

/** A named length measured on the canvas. */
export interface Measurement {
  readonly id: number;
  readonly points: readonly Point[];
  readonly mm: number;
}

/** Props of {@link PieceCanvas}. */
interface Props {
  readonly doc: PatternDocument;
  readonly piece: DocumentPiece;
  readonly client: EditorClient;
  readonly mode: "measure" | "draw";
  readonly selected: string | null;
  readonly onSelect: (id: string | null) => void;
  readonly onCommand: (command: EditorCommand) => void;
  readonly onView: (view: FinishedView) => void;
  readonly photo: { readonly src: string; readonly matrix: Matrix3; readonly opacity: number } | null;
  readonly showPiece: boolean;
  readonly measurements: readonly Measurement[];
  readonly pending: readonly Point[];
  readonly onPoint: (p: Point) => void;
}

/** What a pointer is moving. */
interface Drag {
  readonly command: (to: Point) => EditorCommand;
  readonly offset: Point;
  last: Point;
}

/** Keeps the drawing about this far from the canvas edges, mm. */
const MARGIN = 40;
const STEP: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Centimetres with one decimal, in the digits of the app. */
export function cm(mm: number): string {
  return (mm / 10).toFixed(1);
}

export function PieceCanvas(props: Readonly<Props>): ReactElement {
  const { doc, piece, client, mode, selected, onSelect, onCommand, onView, photo } = props;
  const t = useTranslations("patternEditorSpike");
  const locale = useLocale();
  const xs = piece.nodes.map((n) => n.at.x);
  const ys = piece.nodes.map((n) => n.at.y);
  const frame = useRef<{ id: string; x: number; y: number; widthMm: number; heightMm: number }>(null);
  if (frame.current?.id !== piece.id)
    frame.current = {
      id: piece.id,
      x: Math.min(...xs) - MARGIN,
      y: Math.min(...ys) - MARGIN,
      widthMm: Math.max(...xs) - Math.min(...xs) + 2 * MARGIN,
      heightMm: Math.max(...ys) - Math.min(...ys) + 2 * MARGIN,
    };
  const origin = frame.current;
  const sheet = photo ? { widthMm: 640, heightMm: 540 } : origin;
  const shift = photo ? { x: 0, y: 0 } : { x: origin.x, y: origin.y };
  const { containerRef, viewport, handlers, zoomIn, zoomOut, fit } = useViewportGestures(
    sheet,
    (_target, at) => {
      if (mode === "measure")
        props.onPoint({
          x: (at.x - viewport.tx) / viewport.zoom + shift.x,
          y: (at.y - viewport.ty) / viewport.zoom + shift.y,
        });
      else onSelect(null);
    },
  );
  const stitch = useRef<SVGPathElement>(null);
  const cut = useRef<SVGPathElement>(null);
  const dots = useRef(new Map<string, SVGGraphicsElement>());
  const drag = useRef<Drag | null>(null);
  const queued = useRef(0);

  // The committed cut line; while a node moves, `paint` asks for its own.
  useEffect(() => {
    client.finish(doc, piece.id, (view) => {
      cut.current?.setAttribute("d", view.cutD);
      onView(view);
    });
  }, [client, doc, piece.id, onView]);

  const toMm = (e: PointerEvent): Point => {
    const box = containerRef.current!.getBoundingClientRect();
    return {
      x: (e.clientX - box.left - viewport.tx) / viewport.zoom + shift.x,
      y: (e.clientY - box.top - viewport.ty) / viewport.zoom + shift.y,
    };
  };
  /** Draws the piece as it would be if the drag ended here. */
  const paint = (command: EditorCommand): void => {
    const next = applyCommand(doc, command);
    const live = next.pieces.find((p) => p.id === piece.id)!;
    stitch.current?.setAttribute("d", pathData(nodesToPath(live.nodes)));
    for (const n of live.nodes) {
      dots.current.get(n.id)?.setAttribute("d", `M${n.at.x} ${n.at.y}h0`);
      for (const side of ["in", "out"] as const) {
        const h = n[side];
        if (!h) continue;
        dots.current.get(`${n.id}-${side}`)?.setAttribute("d", `M${h.x} ${h.y}h0`);
        dots.current.get(`${n.id}-${side}-line`)?.setAttribute("d", `M${n.at.x} ${n.at.y}L${h.x} ${h.y}`);
      }
    }
    client.finish(next, piece.id, (view) => {
      cut.current?.setAttribute("d", view.cutD);
      onView(view);
    });
  };
  const start = (e: PointerEvent, at: Point, command: Drag["command"]): void => {
    if (mode !== "draw" || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toMm(e);
    drag.current = { command, offset: { x: at.x - p.x, y: at.y - p.y }, last: at };
  };
  const moveDrag = (e: PointerEvent): void => {
    const d = drag.current;
    if (!d) return;
    e.stopPropagation();
    const p = toMm(e);
    d.last = { x: p.x + d.offset.x, y: p.y + d.offset.y };
    if (queued.current === 0)
      queued.current = requestAnimationFrame(() => {
        queued.current = 0;
        if (drag.current) paint(drag.current.command(drag.current.last));
      });
  };
  const endDrag = (e: PointerEvent, keep: boolean): void => {
    const d = drag.current;
    if (!d) return;
    e.stopPropagation();
    drag.current = null;
    cancelAnimationFrame(queued.current);
    queued.current = 0;
    paint(d.command(d.last));
    if (keep) onCommand(d.command(d.last));
  };
  const onNodeKey = (e: KeyboardEvent, nodeId: string, at: Point): void => {
    const step = STEP[e.key];
    if (e.key === "Enter" || e.key === " ") onSelect(nodeId);
    else if (e.key === "Delete") onCommand({ type: "remove-node", payload: { pieceId: piece.id, nodeId } });
    else if (step) {
      const k = e.shiftKey ? 10 : 1;
      onCommand({
        type: "move-node",
        payload: { pieceId: piece.id, nodeId, to: { x: at.x + step[0] * k, y: at.y + step[1] * k } },
      });
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const dragProps = {
    onPointerMove: moveDrag,
    onPointerUp: (e: PointerEvent) => endDrag(e, true),
    onPointerCancel: (e: PointerEvent) => endDrag(e, false),
  };
  const keep = (id: string) => (el: SVGGraphicsElement | null) => {
    if (el) dots.current.set(id, el);
    else dots.current.delete(id);
  };
  const line = { vectorEffect: "non-scaling-stroke" as const, fill: "none" };
  const active = piece.nodes.find((n) => n.id === selected);
  const pxPerCm = viewport.zoom * 10;
  return (
    <>
      <div
        ref={containerRef}
        {...handlers}
        dir="ltr"
        role="application"
        aria-label={t("canvas")}
        tabIndex={0}
        data-testid="editor-canvas"
        data-zoom={viewport.zoom.toFixed(4)}
        data-tx={viewport.tx}
        data-ty={viewport.ty}
        data-x={shift.x}
        data-y={shift.y}
        className="relative min-h-0 flex-1 touch-none overflow-hidden rounded-lg bg-surface shadow-card"
        style={{
          backgroundImage:
            "linear-gradient(var(--color-line) 1px, transparent 1px), linear-gradient(90deg, var(--color-line) 1px, transparent 1px)",
          backgroundSize: `${pxPerCm}px ${pxPerCm}px`,
          backgroundPosition: `${viewport.tx}px ${viewport.ty}px`,
        }}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local data URL under a projective CSS transform
          <img
            src={photo.src}
            alt=""
            draggable={false}
            className="pointer-events-none absolute"
            style={{
              left: 0,
              top: 0,
              maxWidth: "none",
              width: PHOTO.width,
              height: PHOTO.height,
              opacity: photo.opacity,
              transformOrigin: "0 0",
              transform: `translate(${viewport.tx}px, ${viewport.ty}px) scale(${viewport.zoom}) ${toCssMatrix(photo.matrix)}`,
            }}
          />
        ) : null}
        <svg className="absolute size-full" style={{ left: 0, top: 0 }}>
          <g
            transform={`translate(${viewport.tx} ${viewport.ty}) scale(${viewport.zoom}) translate(${-shift.x} ${-shift.y})`}
          >
            {props.showPiece ? (
              <>
                <path
                  ref={cut}
                  data-testid="cut-line"
                  {...line}
                  stroke="var(--color-primary)"
                  strokeWidth={1.6}
                  strokeDasharray="6 5"
                />
                <path
                  ref={stitch}
                  data-testid="stitch-line"
                  {...line}
                  d={pathData(nodesToPath(piece.nodes))}
                  fill="var(--color-primary-soft)"
                  fillOpacity={photo ? 0.3 : 0.7}
                  stroke="var(--color-primary)"
                  strokeWidth={2.2}
                />
              </>
            ) : null}
            {props.showPiece && mode === "draw" && active
              ? (["in", "out"] as const).map((side) => {
                  const h = active[side];
                  return h ? (
                    <g key={side}>
                      <path
                        ref={keep(`${active.id}-${side}-line`)}
                        {...line}
                        d={`M${active.at.x} ${active.at.y}L${h.x} ${h.y}`}
                        stroke="var(--color-accent)"
                        strokeWidth={1.2}
                      />
                      <path
                        ref={keep(`${active.id}-${side}`)}
                        {...line}
                        d={`M${h.x} ${h.y}h0`}
                        stroke="var(--color-accent)"
                        strokeWidth={11}
                        strokeLinecap="round"
                      />
                      <path
                        {...line}
                        d={`M${h.x} ${h.y}h0`}
                        data-testid={`handle-${side}`}
                        stroke="transparent"
                        strokeWidth={44}
                        strokeLinecap="round"
                        pointerEvents="stroke"
                        className="cursor-move"
                        onPointerDown={(e) =>
                          start(e, h, (to) => ({
                            type: "move-handle",
                            payload: { pieceId: piece.id, nodeId: active.id, side, to },
                          }))
                        }
                        {...dragProps}
                      />
                    </g>
                  ) : null;
                })
              : null}
            {props.showPiece && mode === "draw"
              ? piece.nodes.map((n, i) => (
                  <g key={n.id}>
                    <path
                      ref={keep(n.id)}
                      {...line}
                      d={`M${n.at.x} ${n.at.y}h0`}
                      stroke={n.id === selected ? "var(--color-accent)" : "var(--color-primary)"}
                      strokeWidth={n.id === selected ? 13 : 10}
                      strokeLinecap={n.type === "corner" ? "square" : "round"}
                    />
                    <path
                      {...line}
                      d={`M${n.at.x} ${n.at.y}h0`}
                      role="button"
                      tabIndex={0}
                      aria-pressed={n.id === selected}
                      aria-label={t("node", { n: i + 1, x: cm(n.at.x), y: cm(n.at.y) })}
                      data-testid={`node-${n.id}`}
                      stroke="transparent"
                      strokeWidth={44}
                      strokeLinecap="round"
                      pointerEvents="stroke"
                      className="cursor-move outline-none focus-visible:stroke-focus/30"
                      onFocus={() => onSelect(n.id)}
                      onKeyDown={(e) => onNodeKey(e, n.id, n.at)}
                      onPointerDown={(e) => {
                        onSelect(n.id);
                        start(e, n.at, (to) => ({
                          type: "move-node",
                          payload: { pieceId: piece.id, nodeId: n.id, to },
                        }));
                      }}
                      {...dragProps}
                    />
                  </g>
                ))
              : null}
            {props.measurements.map((m) => (
              <path
                key={m.id}
                {...line}
                d={`M${m.points.map((p) => `${p.x} ${p.y}`).join("L")}`}
                stroke="var(--color-order-fitting)"
                strokeWidth={2.5}
              />
            ))}
            {props.pending.map((p, i) => (
              <path
                key={i}
                {...line}
                d={`M${p.x} ${p.y}h0`}
                stroke="var(--color-order-fitting)"
                strokeWidth={10}
                strokeLinecap="round"
              />
            ))}
          </g>
          {props.measurements.map((m) => {
            const [a, b] = [m.points[0]!, m.points.at(-1)!];
            const x = ((a.x + b.x) / 2 - shift.x) * viewport.zoom + viewport.tx;
            const y = ((a.y + b.y) / 2 - shift.y) * viewport.zoom + viewport.ty;
            return (
              <g key={m.id} transform={`translate(${x} ${y})`}>
                <rect x={-38} y={-14} width={76} height={28} rx={9} fill="var(--color-order-fitting-ink)" />
                <text
                  direction={locale === "ar" ? "rtl" : "ltr"}
                  textAnchor="middle"
                  y={5}
                  fill="var(--color-on-primary)"
                  fontSize={14}
                  fontWeight={600}
                >
                  {t("cm", { value: cm(m.mm) })}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div dir="ltr" className="flex gap-1 self-start rounded-md bg-surface p-1 shadow-card">
        <button type="button" className="size-11 text-lg" aria-label={t("zoomOut")} onClick={zoomOut}>
          −
        </button>
        <button type="button" className="h-11 px-2 text-sm" onClick={fit}>
          {t("fit")}
        </button>
        <button type="button" className="size-11 text-lg" aria-label={t("zoomIn")} onClick={zoomIn}>
          +
        </button>
      </div>
    </>
  );
}
