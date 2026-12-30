/** The grid under the drawing and the two rulers beside it (issue #550); a guide is pulled out of a ruler (issue #552). */
import type { DocumentGuide } from "@tafsila/schemas";
import { memo, type ReactElement } from "react";
import type { PxSize, Viewport } from "@/shared/viewport";
import type { RulerHandlers } from "../../hooks/use-ruler-drag";
import { gridPaths, rulerMarks, type Axis } from "../../model/rulers";

/** Thickness of a ruler, in pixels; the canvas starts after it. */
const RULER_PX = 20;
/** Length of a short and a long mark, in pixels. */
const MARK_PX = { minor: 5, major: 10 } as const;
/** Height of the numbers, in pixels. */
const NUMBER_PX = 10;

/** Half the width of the mark of a guide on its ruler, in pixels. */
const GUIDE_MARK_PX = 7;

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

/** Props of {@link Ruler}. */
interface RulerProps {
  /** The axis. */
  readonly axis: Axis;
  /** The left ruler instead of the top one. */
  readonly isVertical: boolean;
  /** Places of the guides that cross this ruler, in mm. */
  readonly guidesMm: readonly number[];
  /** Pull out a new guide. */
  readonly handlers: RulerHandlers;
}

/**
 * One ruler: a strip with marks and centimetre numbers, and a pointer at each guide.
 *
 * @param props - The axis, the guides and the handlers.
 * @returns The strip.
 */
function Ruler({ axis, isVertical, guidesMm, handlers }: Readonly<RulerProps>): ReactElement {
  const marks = rulerMarks(axis);
  return (
    <svg
      aria-hidden="true"
      width={isVertical ? RULER_PX : axis.lengthPx}
      height={isVertical ? axis.lengthPx : RULER_PX}
      data-testid={isVertical ? "ruler-side" : "ruler-top"}
      className={`absolute touch-none bg-surface ${isVertical ? "start-0 top-5 cursor-ew-resize" : "start-5 top-0 cursor-ns-resize"}`}
      {...handlers}
    >
      {guidesMm.map((mm) => {
        const px = axis.originPx + mm * axis.zoom;
        const [before, after] = [px - GUIDE_MARK_PX, px + GUIDE_MARK_PX];
        const from = RULER_PX / 2;
        return (
          <path
            key={mm}
            d={
              isVertical
                ? `M ${from} ${before} L ${RULER_PX} ${px} L ${from} ${after} z`
                : `M ${before} ${from} L ${px} ${RULER_PX} L ${after} ${from} z`
            }
            className="fill-draw-snap-point"
          />
        );
      })}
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

/** Props of {@link Rulers}. */
interface RulersProps extends GuideProps {
  /** The guides on screen. */
  readonly guides: readonly DocumentGuide[];
  /** Gives the handlers of a ruler for the axis of its new guide. */
  readonly pullGuide: (axis: DocumentGuide["axis"]) => RulerHandlers;
}

/**
 * Both rulers and the corner between them. The top ruler gives level guides, the side ruler upright ones.
 *
 * @param props - The view, the size of the canvas and the guides.
 * @returns The rulers.
 */
export function Rulers({ guides, pullGuide, ...view }: Readonly<RulersProps>): ReactElement {
  const { x, y } = axesOf(view);
  /**
   * The places of the guides on one axis.
   *
   * @param axis - The axis.
   * @returns The places in mm.
   */
  const placesOn = (axis: DocumentGuide["axis"]): number[] =>
    guides.filter((guide) => guide.axis === axis).map((guide) => guide.atMm);
  return (
    <>
      <Ruler axis={x} isVertical={false} guidesMm={placesOn("x")} handlers={pullGuide("y")} />
      <Ruler axis={y} isVertical guidesMm={placesOn("y")} handlers={pullGuide("x")} />
      <span aria-hidden="true" className="absolute start-0 top-0 size-5 bg-surface" />
    </>
  );
}
