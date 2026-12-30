"use client";
/** The guides of the canvas in screen pixels: a dashed line with its place in cm; they are never printed (board `EditorDraw`). */
import type { DocumentGuide } from "@tafsila/schemas";
import { Input } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type KeyboardEvent, type ReactElement } from "react";
import type { PxPoint, PxSize, Viewport } from "@/shared/viewport";
import { parseCm } from "../../model/cm-input";
import { cmText } from "../../model/cm-text";

/** Dash of a guide, in pixels. */
const DASH = "3 3";
/** Width of the invisible band that catches a press, in pixels. */
const HIT_PX = 20;
/** Thickness of a guide, and of the chosen one or the one something snaps to. */
const WEIGHT = { rest: 1.2, strong: 2.6 } as const;
/** The label: its size, corner, distances from the line and the edge, and where its text stands. */
const LABEL = { width: 62, height: 22, corner: 7, gap: 6, inset: 8, baseline: 15 } as const;
/** Text height of the label, in pixels. */
const LABEL_TEXT_PX = 12;

/** Props of {@link GuideLayer}. */
interface GuideLayerProps {
  /** The guides. */
  readonly guides: readonly DocumentGuide[];
  /** The view. */
  readonly viewport: Viewport;
  /** Size of the canvas. */
  readonly size: PxSize;
  /** The chosen guide. */
  readonly selectedId: string | undefined;
  /** The guide something snaps to. */
  readonly snappedId: string | undefined;
  /** Whether guides can be chosen and moved now. */
  readonly isActive: boolean;
  /** Called when a guide gets the keyboard focus. */
  readonly onFocus: (guideId: string) => void;
  /** Asks for the exact place of a guide. */
  readonly onEdit: (guideId: string) => void;
}

/**
 * Where a guide is on the screen.
 *
 * @param guide - The guide.
 * @param vp - The view.
 * @returns Its place along its axis, in pixels.
 */
function guidePx({ axis, atMm }: DocumentGuide, vp: Viewport): number {
  return atMm * vp.zoom + (axis === "x" ? vp.tx : vp.ty);
}

/**
 * The corner of the label: beside the start of the line.
 *
 * @param guide - The guide.
 * @param vp - The view.
 * @returns The place in pixels.
 */
function labelPlace(guide: DocumentGuide, vp: Viewport): PxPoint {
  const px = guidePx(guide, vp) + LABEL.gap;
  return guide.axis === "x" ? { x: px, y: LABEL.inset } : { x: LABEL.inset, y: px };
}

/**
 * The place of a guide, written beside its start.
 *
 * @param props - Component props.
 * @param props.at - The corner of the label.
 * @param props.text - The place in cm.
 * @returns The label.
 */
function GuideLabel({ at, text }: Readonly<{ at: PxPoint; text: string }>): ReactElement {
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <rect width={LABEL.width} height={LABEL.height} rx={LABEL.corner} className="fill-draw-snap-point" />
      <text
        x={LABEL.width / 2}
        y={LABEL.baseline}
        fontSize={LABEL_TEXT_PX}
        textAnchor="middle"
        unicodeBidi="plaintext"
        className="fill-surface font-semibold"
      >
        {text}
      </text>
    </g>
  );
}

/**
 * One guide.
 *
 * @param props - The guide and the state of the layer.
 * @returns The line with its label, carrying `data-guide-id`.
 */
function Guide({
  guide,
  viewport,
  size,
  isStrong,
  ...props
}: Readonly<
  Pick<GuideLayerProps, "viewport" | "size" | "isActive" | "onFocus" | "onEdit"> & {
    guide: DocumentGuide;
    isStrong: boolean;
  }
>): ReactElement {
  const t = useTranslations("patternEditor.guides");
  const px = guidePx(guide, viewport);
  const d = guide.axis === "x" ? `M ${px} 0 V ${size.height}` : `M 0 ${px} H ${size.width}`;
  const value = cmText(guide.atMm);
  /**
   * Enter asks for the place, as a double click does.
   *
   * @param e - The key event.
   */
  function onKeyDown(e: KeyboardEvent): void {
    if (e.key !== "Enter") return;
    e.preventDefault();
    e.stopPropagation();
    props.onEdit(guide.id);
  }
  const button = props.isActive
    ? ({
        role: "button",
        tabIndex: 0,
        "aria-label": t(guide.axis === "x" ? "upright" : "level", { value }),
        onFocus: () => props.onFocus(guide.id),
        onKeyDown,
      } as const)
    : {};
  return (
    <g
      data-guide-id={guide.id}
      {...button}
      className={`focus-visible:outline-2 focus-visible:outline-focus ${props.isActive ? "cursor-move" : "pointer-events-none"}`}
    >
      <path d={d} strokeWidth={HIT_PX} className="stroke-transparent" />
      <path
        d={d}
        strokeWidth={isStrong ? WEIGHT.strong : WEIGHT.rest}
        strokeDasharray={DASH}
        className="stroke-draw-snap-point"
      />
      <GuideLabel at={labelPlace(guide, viewport)} text={t("value", { value })} />
    </g>
  );
}

/**
 * Draws the guides.
 *
 * @param props - The guides, the view and what is chosen.
 * @returns The layer.
 */
export function GuideLayer({
  guides,
  selectedId,
  snappedId,
  ...rest
}: Readonly<GuideLayerProps>): ReactElement {
  return (
    <g data-testid="editor-guides">
      {guides.map((guide) => (
        <Guide
          key={guide.id}
          guide={guide}
          isStrong={guide.id === selectedId || guide.id === snappedId}
          {...rest}
        />
      ))}
    </g>
  );
}

/** Props of {@link GuideInput}. */
interface GuideInputProps extends Pick<GuideLayerProps, "viewport"> {
  /** The guide. */
  readonly guide: DocumentGuide;
  /** Puts it at a place, in mm. */
  readonly onChange: (mm: number) => void;
  /** Closes the field. */
  readonly onClose: () => void;
}

/**
 * The field over the label of a guide: Enter applies, Escape closes, a text that is not a number changes nothing.
 *
 * @param props - The guide, the view and what to call.
 * @returns The field.
 */
export function GuideInput({ guide, viewport, onChange, onClose }: Readonly<GuideInputProps>): ReactElement {
  const t = useTranslations("patternEditor.guides");
  const [text, setText] = useState(cmText(guide.atMm));
  const mm = parseCm(text);
  const { x, y } = labelPlace(guide, viewport);
  /** Applies a number and closes. */
  function commit(): void {
    if (mm !== null) onChange(mm);
    onClose();
  }
  return (
    <Input
      autoFocus
      onFocus={(e) => e.target.select()}
      dir="ltr"
      inputMode="decimal"
      aria-label={t("place")}
      aria-invalid={mm === null}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") onClose();
      }}
      className="absolute w-24!"
      style={{ insetInlineStart: x, insetBlockStart: y }}
      data-testid="guide-input"
    />
  );
}
