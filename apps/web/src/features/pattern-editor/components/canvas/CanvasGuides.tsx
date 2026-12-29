/** The grid under the drawing and the two rulers beside it (issue #550). Both only follow the view, so a drag skips them. */
import { memo, type ReactElement } from "react";
import type { PxSize, Viewport } from "@/shared/viewport";
import { gridPaths, rulerMarks, type Axis } from "../../model/rulers";

/** Thickness of a ruler, in pixels; the canvas starts after it. */
const RULER_PX = 20;
/** Length of a short and a long mark, in pixels. */
const MARK_PX = { minor: 5, major: 10 } as const;
/** Height of the numbers, in pixels. */
const NUMBER_PX = 10;

/** Props of {@link GridLines} and {@link Rulers}. */
interface GuideProps {
  /** The view. */
  readonly viewport: Viewport;
  /** Size of the canvas. */
  readonly size: PxSize;
}

/**
 * The two axes of a view.
 *
 * @param props - The view and the size.
 * @returns The axes.
 */
function axesOf({ viewport, size }: GuideProps): { readonly x: Axis; readonly y: Axis } {
  const { zoom, tx, ty } = viewport;
  return {
    x: { zoom, originPx: tx, lengthPx: size.width },
    y: { zoom, originPx: ty, lengthPx: size.height },
  };
}

/**
 * The grid: a thin line every centimetre and a strong one every five.
 *
 * @param props - The view and the size.
 * @returns Two paths.
 */
export const GridLines = memo(function GridLines(props: Readonly<GuideProps>): ReactElement {
  const { x, y } = axesOf(props);
  const { minor, major } = gridPaths(x, y);
  return (
    <g data-testid="editor-grid" fill="none" strokeWidth={1}>
      <path d={minor} className="stroke-draw-grid-minor" />
      <path d={major} className="stroke-draw-grid-major" />
    </g>
  );
});

/**
 * One ruler: a strip with marks and centimetre numbers.
 *
 * @param props - Component props.
 * @param props.axis - The axis.
 * @param props.isVertical - The left ruler instead of the top one.
 * @returns The strip.
 */
function Ruler({ axis, isVertical }: Readonly<{ axis: Axis; isVertical: boolean }>): ReactElement {
  const marks = rulerMarks(axis);
  return (
    <svg
      aria-hidden="true"
      width={isVertical ? RULER_PX : axis.lengthPx}
      height={isVertical ? axis.lengthPx : RULER_PX}
      className={`pointer-events-none absolute bg-surface ${isVertical ? "start-0 top-5" : "start-5 top-0"}`}
    >
      {marks.map(({ px, cm, isMajor }) => {
        const from = RULER_PX - (isMajor ? MARK_PX.major : MARK_PX.minor);
        return (
          <g key={cm}>
            <path
              d={isVertical ? `M ${from} ${px} H ${RULER_PX}` : `M ${px} ${from} V ${RULER_PX}`}
              className="stroke-border"
            />
            {isMajor ? (
              <text
                fontSize={NUMBER_PX}
                transform={isVertical ? `translate(9 ${px + 2}) rotate(-90)` : `translate(${px + 2} 9)`}
                textAnchor={isVertical ? "end" : "start"}
                className="fill-muted"
              >
                {cm}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Both rulers and the corner between them.
 *
 * @param props - The view and the size of the canvas.
 * @returns The rulers.
 */
export const Rulers = memo(function Rulers(props: Readonly<GuideProps>): ReactElement {
  const { x, y } = axesOf(props);
  return (
    <>
      <Ruler axis={x} isVertical={false} />
      <Ruler axis={y} isVertical />
      <span aria-hidden="true" className="absolute start-0 top-0 size-5 bg-surface" />
    </>
  );
});
