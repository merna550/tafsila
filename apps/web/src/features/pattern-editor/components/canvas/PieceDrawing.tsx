"use client";
/** One piece on the canvas in its own millimetres, with the line weights of the approved board (issue #550). */
import { LINE_STYLES, type LineKind, type LoneScenePiece, pathData } from "@tafsila/engine/viewer";
import { nodesToPath } from "@tafsila/pattern-document";
import type { DocumentPiece } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import { memo, type CSSProperties, type ReactElement } from "react";
import { foldMarks } from "../../model/fold-marks";

/** Keeps a line the same thickness on screen at any zoom. */
const SCREEN_STROKE: CSSProperties = { vectorEffect: "non-scaling-stroke" };
/** Width of the invisible band that catches a press on an edge, in screen pixels. */
const EDGE_HIT_PX = 16;
/** Width of the chosen edge, in screen pixels. */
const EDGE_CHOSEN_PX = 4;
/** Text height of the small words on a piece, in mm. */
const WORD_MM = 8;
/** Radius of the drill point of a dart, in mm. */
const DRILL_MM = 1.5;

/** Colour of each line. */
const COLOURS: Readonly<Record<LineKind, string>> = {
  cut: "stroke-draw-cut",
  stitch: "stroke-draw-stitch",
  construction: "stroke-draw-construction",
  grain: "stroke-draw-cut",
  notch: "stroke-draw-cut",
  dart: "stroke-draw-dart fill-draw-dart/20",
  fold: "stroke-draw-cut",
};

/**
 * One line of the pattern in its own style.
 *
 * @param props - Component props.
 * @param props.kind - What the line means.
 * @param props.d - Path data in mm.
 * @returns The path.
 */
function PatternLine({ kind, d }: Readonly<{ kind: LineKind; d: string }>): ReactElement {
  const { weight, dash } = LINE_STYLES[kind];
  return (
    <path
      d={d}
      data-line={kind}
      strokeWidth={weight}
      strokeDasharray={dash.length > 0 ? dash.join(" ") : undefined}
      strokeLinejoin="round"
      className={kind === "dart" ? COLOURS.dart : `fill-none ${COLOURS[kind]}`}
      style={SCREEN_STROKE}
    />
  );
}

/** Props of {@link PieceDrawing}. */
interface PieceDrawingProps {
  /** The piece as it is now, also under a drag. */
  readonly piece: DocumentPiece;
  /** Its finished drawing; during a drag it follows a moment later. */
  readonly drawing: LoneScenePiece;
  /** Whether the piece is chosen. */
  readonly isSelected: boolean;
  /** The chosen edge of the piece. */
  readonly edgeId: string | undefined;
}

/**
 * Bust, waist and hip lines with their names.
 *
 * @param props - Component props.
 * @param props.drawing - The finished drawing.
 * @returns The guides.
 */
function BodyLines({ drawing }: Readonly<Pick<PieceDrawingProps, "drawing">>): ReactElement {
  const t = useTranslations("patternEditor.canvas");
  return (
    <>
      {drawing.bodyLines.map((line) => (
        <g key={line.id}>
          <PatternLine kind="construction" d={line.d} />
          <text
            x={line.at.x + WORD_MM}
            y={line.at.y - 2}
            fontSize={WORD_MM}
            className="fill-draw-construction"
          >
            {t(line.measurement)}
          </text>
        </g>
      ))}
    </>
  );
}

/**
 * Darts, notches, grain line, fold words and labels.
 *
 * @param props - The piece and its drawing.
 * @returns The marks.
 */
function PieceMarks({
  piece,
  drawing,
}: Readonly<Pick<PieceDrawingProps, "piece" | "drawing">>): ReactElement {
  const t = useTranslations("patternEditor.canvas");
  return (
    <g className="pointer-events-none">
      {drawing.darts.map((dart) => (
        <PatternLine key={dart.id} kind="dart" d={dart.d} />
      ))}
      {piece.darts.map((dart) => (
        <circle key={dart.id} cx={dart.apex.x} cy={dart.apex.y} r={DRILL_MM} className="fill-draw-dart" />
      ))}
      <PatternLine kind="grain" d={drawing.grainD} />
      {drawing.notches.map((notch) => (
        <PatternLine key={notch.id} kind="notch" d={notch.d} />
      ))}
      {foldMarks(piece).map((fold) => (
        <g key={fold.id}>
          <PatternLine kind="fold" d={fold.d} />
          <text
            transform={`translate(${fold.at.x} ${fold.at.y}) rotate(${fold.angleDeg})`}
            y={-3}
            fontSize={WORD_MM}
            textAnchor="middle"
            className="fill-draw-cut"
          >
            {t("fold")}
          </text>
        </g>
      ))}
      {drawing.labels.map((label) => (
        <text
          key={label.id}
          transform={`translate(${label.at.x} ${label.at.y}) rotate(${label.rotationDeg})`}
          fontSize={label.sizeMm}
          textAnchor="middle"
          direction="rtl"
          unicodeBidi="plaintext"
          className="fill-text font-semibold"
        >
          {label.text.ar}
        </text>
      ))}
    </g>
  );
}

/**
 * Draws one piece. The stitch line comes from the nodes, so it follows the pointer at once.
 *
 * @param props - The piece, its drawing and what is chosen.
 * @returns The piece group at its place on the canvas, carrying `data-piece-id`.
 */
export const PieceDrawing = memo(function PieceDrawing({
  piece,
  drawing,
  isSelected,
  edgeId,
}: Readonly<PieceDrawingProps>): ReactElement {
  const { x, y, rotationDeg } = piece.placement;
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${rotationDeg})`}
      data-piece-id={piece.id}
      data-selected={isSelected || undefined}
    >
      <path d={drawing.cutD} className={isSelected ? "fill-primary/20" : "fill-text/5"} />
      <BodyLines drawing={drawing} />
      <PatternLine kind="cut" d={drawing.cutD} />
      <PatternLine kind="stitch" d={pathData(nodesToPath(piece.nodes), true)} />
      {drawing.edges.map((edge) => (
        <path
          key={edge.id}
          d={edge.d}
          data-edge-id={edge.id}
          strokeWidth={edge.id === edgeId ? EDGE_CHOSEN_PX : EDGE_HIT_PX}
          strokeLinecap="round"
          className={edge.id === edgeId ? "fill-none stroke-primary" : "fill-none stroke-transparent"}
          style={SCREEN_STROKE}
        />
      ))}
      <PieceMarks piece={piece} drawing={drawing} />
    </g>
  );
});
