"use client";
/** Four draggable corners on the raw photo; together with a known rectangle they give the real scale and undo the angle. */
import type { Point } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import { useRef, type KeyboardEvent, type PointerEvent, type ReactElement } from "react";
import { PHOTO } from "./sample-photo";

export function Calibrator({
  src,
  corners,
  onChange,
}: Readonly<{ src: string; corners: readonly Point[]; onChange: (c: Point[]) => void }>): ReactElement {
  const t = useTranslations("patternEditorSpike");
  const svg = useRef<SVGSVGElement>(null);
  const held = useRef<number | null>(null);
  const at = (e: PointerEvent): Point => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  };
  const set = (i: number, p: Point): void => onChange(corners.map((c, k) => (k === i ? p : c)));
  const key = (e: KeyboardEvent, i: number): void => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step) return;
    e.preventDefault();
    set(i, { x: corners[i]!.x + step[0]!, y: corners[i]!.y + step[1]! });
  };
  return (
    <svg
      ref={svg}
      data-testid="calibrator"
      viewBox={`0 0 ${PHOTO.width} ${PHOTO.height}`}
      className="min-h-0 w-full flex-1 touch-none rounded-lg bg-text shadow-card"
      aria-label={t("photo")}
    >
      <image href={src} width={PHOTO.width} height={PHOTO.height} />
      <path
        d={`M${corners.map((c) => `${c.x} ${c.y}`).join("L")}Z`}
        fill="var(--color-primary)"
        fillOpacity={0.12}
        stroke="var(--color-primary)"
        strokeWidth={2}
        strokeDasharray="8 6"
        vectorEffect="non-scaling-stroke"
      />
      {corners.map((c, i) => (
        <g key={i}>
          <circle cx={c.x} cy={c.y} r={12} fill="none" stroke="var(--color-primary)" strokeWidth={4} />
          <path
            d={`M${c.x - 20} ${c.y}h40M${c.x} ${c.y - 20}v40`}
            stroke="var(--color-primary)"
            strokeWidth={1.5}
          />
          <circle
            cx={c.x}
            cy={c.y}
            r={36}
            fill="transparent"
            role="button"
            tabIndex={0}
            aria-label={t("corner", { n: i + 1 })}
            data-testid={`corner-${i}`}
            className="cursor-move"
            onKeyDown={(e) => key(e, i)}
            onPointerDown={(e) => {
              held.current = i;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => (held.current === i ? set(i, at(e)) : undefined)}
            onPointerUp={() => (held.current = null)}
            onPointerCancel={() => (held.current = null)}
          />
        </g>
      ))}
    </svg>
  );
}
