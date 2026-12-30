"use client";
/** What helps while a node moves: the snap sign with its guides, and the lengths beside the lines (FR-EDIT-03). */
import type { Snap, SnapKind } from "@tafsila/pattern-document";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { PxPoint, Viewport } from "@/shared/viewport";
import { cmText } from "../../model/cm-text";
import { toScreen } from "../../model/hit-test";
import type { LiveLength } from "../../model/live-lengths";

/** Half the size of a snap sign, in pixels. */
const SIGN_PX = 7;
/** How far a text stands from its place, in pixels. */
const TEXT_GAP_PX = 14;
/** Text height, in pixels. */
const TEXT_PX = 13;

/** Colour of each snap sign. */
const COLOURS: Readonly<Record<SnapKind, string>> = {
  point: "stroke-draw-snap-point",
  intersection: "stroke-draw-snap-point",
  middle: "stroke-draw-snap-middle",
  align: "stroke-draw-snap-align",
  grid: "stroke-draw-construction",
};

/** The square of a node and of a crossing. */
const SQUARE = `M ${-SIGN_PX} ${-SIGN_PX} H ${SIGN_PX} V ${SIGN_PX} H ${-SIGN_PX} z`;

/** Shape of each sign around 0, 0: a square, a triangle, a cross. */
const SHAPES: Readonly<Record<SnapKind, string>> = {
  point: SQUARE,
  intersection: SQUARE,
  middle: `M 0 ${-SIGN_PX} L ${SIGN_PX} ${SIGN_PX} H ${-SIGN_PX} z`,
  align: `M ${-SIGN_PX} 0 V ${SIGN_PX} H ${SIGN_PX} M ${-SIGN_PX} 0 H 0 V ${SIGN_PX}`,
  grid: `M ${-SIGN_PX} 0 H ${SIGN_PX} M 0 ${-SIGN_PX} V ${SIGN_PX}`,
};

/**
 * A short text that stays readable over lines.
 *
 * @param props - Component props.
 * @param props.at - Its middle, in pixels.
 * @param props.text - The text.
 * @returns The text with a halo in the canvas colour.
 */
export function CanvasText({ at, text }: Readonly<{ at: PxPoint; text: string }>): ReactElement {
  return (
    <text
      x={at.x}
      y={at.y}
      fontSize={TEXT_PX}
      textAnchor="middle"
      unicodeBidi="plaintext"
      strokeWidth={5}
      strokeLinejoin="round"
      paintOrder="stroke"
      className="fill-text stroke-draw-canvas font-semibold"
    >
      {text}
    </text>
  );
}

/**
 * The sign of a snap with its guides and its place in cm.
 *
 * @param props - Component props.
 * @param props.snap - What was found.
 * @param props.viewport - The view.
 * @param props.isDrawing - Whether the badge of the drawing says the rest, so no text is needed.
 * @returns The sign.
 */
export function SnapIndicator({
  snap,
  viewport,
  isDrawing = false,
}: Readonly<{ snap: Snap; viewport: Viewport; isDrawing?: boolean }>): ReactElement {
  const t = useTranslations("patternEditor.snap");
  const at = toScreen(viewport, snap.at);
  const text = t("at", { kind: t(snap.kind), x: cmText(snap.at.x), y: cmText(snap.at.y) });
  return (
    <g data-snap={snap.kind}>
      {snap.guides.map((guide, i) => {
        const from = toScreen(viewport, guide.from);
        return (
          <line
            key={i}
            x1={from.x}
            y1={from.y}
            x2={at.x}
            y2={at.y}
            strokeWidth={1.2}
            strokeDasharray="5 4"
            className={COLOURS.align}
          />
        );
      })}
      <path
        d={SHAPES[snap.kind]}
        transform={`translate(${at.x} ${at.y})`}
        strokeWidth={2}
        className={`fill-none ${COLOURS[snap.kind]}`}
      />
      {isDrawing ? null : <CanvasText at={{ x: at.x, y: at.y - TEXT_GAP_PX }} text={text} />}
    </g>
  );
}

/**
 * The lengths beside the lines.
 *
 * @param props - Component props.
 * @param props.lengths - The lengths and their places.
 * @param props.viewport - The view.
 * @returns The texts.
 */
export function LengthLabels({
  lengths,
  viewport,
}: Readonly<{ lengths: readonly LiveLength[]; viewport: Viewport }>): ReactElement {
  const t = useTranslations("patternEditor.canvas");
  return (
    <g data-testid="editor-lengths">
      {lengths.map(({ key, at, mm }) => {
        const { x, y } = toScreen(viewport, at);
        return (
          <CanvasText
            key={key}
            at={{ x, y: y - TEXT_GAP_PX / 2 }}
            text={t("length", { value: cmText(mm) })}
          />
        );
      })}
    </g>
  );
}
