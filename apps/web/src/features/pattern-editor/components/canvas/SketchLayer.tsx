"use client";
/** What is being drawn (board `EditorDraw`): set lines are solid, the next one is dashed, and a badge says its length and angle. */
import { LINE_STYLES, pathData } from "@tafsila/engine/viewer";
import { nodesToOpenPath, nodesToPath } from "@tafsila/pattern-document";
import type { Point } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { PxPoint, Viewport } from "@/shared/viewport";
import { cmText } from "../../model/cm-text";
import { toScreen } from "../../model/hit-test";
import { isShapeTool, sketchNodes, stepBetween, type Sketch } from "../../model/sketch";
import { SnapIndicator } from "./DragMarks";
import { SCREEN_STROKE } from "./PieceDrawing";

/** Thickness and dash of the line that is not set yet. */
const NEXT_LINE = { width: 2, dash: "6 4" } as const;
/** Side of a point that is set, in pixels. */
const POINT_PX = 10;
/** Radius of the next point, in pixels. */
const NEXT_RADIUS_PX = 5;
/** Radius of a handle, in pixels. */
const HANDLE_RADIUS_PX = 4;
/** The badge: its size, its corner, its distance from the pointer, and where its two rows stand. */
const BADGE = { width: 132, height: 42, corner: 9, gap: 14, firstRow: 17, secondRow: 33 } as const;
/** Text heights of the two rows, in pixels. */
const BADGE_TEXT_PX = { first: 13, second: 12 } as const;

/** Props of {@link SketchLayer}. */
interface SketchLayerProps {
  /** What is drawn. */
  readonly sketch: Sketch;
  /** The view. */
  readonly viewport: Viewport;
  /** Width of the canvas, so the badge stays on it. */
  readonly widthPx: number;
}

/**
 * The lines that are set and the ones that would come next, in mm.
 *
 * @param sketch - What is drawn.
 * @returns Path data; empty when there is none.
 */
function sketchPaths({ tool, points, hover }: Sketch): { readonly set: string; readonly next: string } {
  const all = hover ? [...points, hover] : points;
  if (isShapeTool(tool)) {
    const nodes = sketchNodes(tool, all, "closed");
    return { set: "", next: pathData(nodesToPath(nodes), true) };
  }
  const sides = nodesToOpenPath(sketchNodes(tool, all, "open"));
  const done = Math.max(0, points.length - 1);
  return { set: pathData(sides.slice(0, done), false), next: pathData(sides.slice(done), false) };
}

/**
 * The two lines of text for the next point.
 *
 * @param props - What is drawn.
 * @returns Length over angle and snap; width by height for a rectangle; the radius for a circle; null at the first point.
 */
function useBadgeText({ tool, points, hover }: Sketch): readonly [string, string] | null {
  const t = useTranslations("patternEditor.draw");
  const snaps = useTranslations("patternEditor.snap");
  const last = points.at(-1)?.at;
  if (!last || !hover) return null;
  const snap = hover.snap ? snaps(hover.snap.kind) : "";
  const { mm, deg } = stepBetween(last, hover.at);
  if (tool === "rectangle") {
    const [width, height] = [Math.abs(hover.at.x - last.x), Math.abs(hover.at.y - last.y)];
    return [t("sizeValue", { width: cmText(width), height: cmText(height) }), snap];
  }
  if (tool === "circle") return [t("radiusValue", { value: cmText(mm) }), snap];
  // `+ 0` turns -0 into 0, which would print as "-0".
  const angle = t("angleValue", { value: Math.round(deg) + 0 });
  return [t("lengthValue", { value: cmText(mm) }), snap ? t("angleAndSnap", { angle, snap }) : angle];
}

/**
 * The badge beside the pointer, above it so a finger does not cover it.
 *
 * @param props - Component props.
 * @param props.at - The next point, in pixels.
 * @param props.rows - Its two texts.
 * @param props.widthPx - Width of the canvas.
 * @returns The badge.
 */
function Badge({
  at,
  rows: [first, second],
  widthPx,
}: Readonly<{ at: PxPoint; rows: readonly [string, string]; widthPx: number }>): ReactElement {
  const isAtEdge = at.x + BADGE.gap + BADGE.width > widthPx;
  const x = isAtEdge ? at.x - BADGE.gap - BADGE.width : at.x + BADGE.gap;
  const text = { x: BADGE.width / 2, textAnchor: "middle", unicodeBidi: "plaintext" } as const;
  return (
    <g transform={`translate(${x} ${at.y - BADGE.gap - BADGE.height})`} data-testid="sketch-badge">
      <rect
        width={BADGE.width}
        height={BADGE.height}
        rx={BADGE.corner}
        className="fill-surface stroke-primary"
      />
      <text
        {...text}
        y={BADGE.firstRow}
        fontSize={BADGE_TEXT_PX.first}
        className="fill-primary font-semibold"
      >
        {first}
      </text>
      <text {...text} y={BADGE.secondRow} fontSize={BADGE_TEXT_PX.second} className="fill-muted">
        {second}
      </text>
    </g>
  );
}

/**
 * The points that are set; a point with handles is round.
 *
 * @param props - What is drawn and the view.
 * @returns The signs.
 */
function SketchPoints({ sketch, viewport }: Readonly<Omit<SketchLayerProps, "widthPx">>): ReactElement {
  const look = "fill-surface stroke-draw-cut";
  return (
    <g data-testid="sketch-points" strokeWidth={2}>
      {sketch.points.map(({ at, out }, i) => {
        const { x, y } = toScreen(viewport, at);
        return out ? (
          <circle key={i} cx={x} cy={y} r={POINT_PX / 2} className={look} />
        ) : (
          <rect
            key={i}
            x={x - POINT_PX / 2}
            y={y - POINT_PX / 2}
            width={POINT_PX}
            height={POINT_PX}
            rx={2}
            className={look}
          />
        );
      })}
    </g>
  );
}

/**
 * The two handles of a point while it is dragged.
 *
 * @param props - Component props.
 * @param props.at - The point, in mm.
 * @param props.out - The handle under the pointer, in mm.
 * @param props.viewport - The view.
 * @returns The line through both, with their circles.
 */
function DraggedHandles({
  at,
  out,
  viewport,
}: Readonly<{ at: Point; out: Point; viewport: Viewport }>): ReactElement {
  const middle = toScreen(viewport, at);
  const to = toScreen(viewport, out);
  const from = { x: 2 * middle.x - to.x, y: 2 * middle.y - to.y };
  return (
    <g className="fill-surface stroke-primary" strokeWidth={1.4}>
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
      <circle cx={from.x} cy={from.y} r={HANDLE_RADIUS_PX} />
      <circle cx={to.x} cy={to.y} r={HANDLE_RADIUS_PX} />
    </g>
  );
}

/**
 * Draws the sketch.
 *
 * @param props - What is drawn, the view and the width of the canvas.
 * @returns The lines, the points, the next point and the badge.
 */
export function SketchLayer({ sketch, viewport, widthPx }: Readonly<SketchLayerProps>): ReactElement {
  const { hover } = sketch;
  const rows = useBadgeText(sketch);
  const paths = sketchPaths(sketch);
  const next = hover && toScreen(viewport, hover.at);
  return (
    <g data-testid="sketch" className="pointer-events-none">
      <g
        transform={`translate(${viewport.tx} ${viewport.ty}) scale(${viewport.zoom})`}
        fill="none"
        strokeLinejoin="round"
      >
        <path
          d={paths.set}
          strokeWidth={LINE_STYLES.cut.weight}
          className="stroke-draw-cut"
          style={SCREEN_STROKE}
        />
        <path
          d={paths.next}
          strokeWidth={NEXT_LINE.width}
          strokeDasharray={NEXT_LINE.dash}
          className="stroke-primary"
          style={SCREEN_STROKE}
        />
      </g>
      <SketchPoints sketch={sketch} viewport={viewport} />
      {hover?.out ? <DraggedHandles at={hover.at} out={hover.out} viewport={viewport} /> : null}
      {hover?.snap ? <SnapIndicator snap={hover.snap} viewport={viewport} isDrawing /> : null}
      {next ? <circle cx={next.x} cy={next.y} r={NEXT_RADIUS_PX} className="fill-primary" /> : null}
      {next && rows ? <Badge at={next} rows={rows} widthPx={widthPx} /> : null}
    </g>
  );
}
