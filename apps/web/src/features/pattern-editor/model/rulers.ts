/** Ruler marks and grid lines for one zoom, in screen pixels: a line every centimetre, a strong one every five. */

/** One axis of the view. */
export interface Axis {
  /** Pixels per mm. */
  readonly zoom: number;
  /** Where 0 mm is, in pixels. */
  readonly originPx: number;
  /** Visible length in pixels. */
  readonly lengthPx: number;
}

/** One mark of a ruler. */
export interface RulerMark {
  /** Its place in pixels. */
  readonly px: number;
  /** Its place in cm. */
  readonly cm: number;
  /** True every five centimetres, or more when they are too close. */
  readonly isMajor: boolean;
}

/** Millimetres in a centimetre. */
const MM_PER_CM = 10;
/** Centimetres between two strong lines. */
const MAJOR_CM = 5;
/** Lines closer than this are left out, in pixels. */
const MIN_MINOR_PX = 6;
/** Numbers closer than this overlap, in pixels. */
const MIN_NUMBER_PX = 44;
/** Steps the strong lines grow by when they get too close, in cm. */
const MAJOR_STEPS_CM = [MAJOR_CM, 10, 20, 50, 100, 200, 500] as const; // eslint-disable-line no-magic-numbers -- round numbers

/**
 * How far apart the strong lines are.
 *
 * @param zoom - Pixels per mm.
 * @returns The step in cm.
 */
function majorStepCm(zoom: number): number {
  const pxPerCm = zoom * MM_PER_CM;
  return MAJOR_STEPS_CM.find((step) => step * pxPerCm >= MIN_NUMBER_PX) ?? MAJOR_STEPS_CM.at(-1)!;
}

/**
 * The marks that are visible on one axis.
 *
 * @param axis - Zoom, origin and length.
 * @returns The marks from start to end.
 */
export function rulerMarks({ zoom, originPx, lengthPx }: Axis): RulerMark[] {
  const pxPerCm = zoom * MM_PER_CM;
  const major = majorStepCm(zoom);
  const step = pxPerCm >= MIN_MINOR_PX ? 1 : major;
  const first = Math.ceil(-originPx / pxPerCm / step);
  const last = Math.floor((lengthPx - originPx) / pxPerCm / step);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => {
    // `+ 0` turns -0 into 0, which would print as "-0".
    const cm = (first + i) * step + 0;
    return { px: originPx + cm * pxPerCm, cm, isMajor: cm % major === 0 };
  });
}

/**
 * The grid as path data, in pixels.
 *
 * @param x - The horizontal axis.
 * @param y - The vertical axis.
 * @returns The thin and the strong lines.
 */
export function gridPaths(x: Axis, y: Axis): { readonly minor: string; readonly major: string } {
  const lines = [
    ...rulerMarks(x).map((mark) => ({ mark, d: `M ${mark.px} 0 V ${y.lengthPx}` })),
    ...rulerMarks(y).map((mark) => ({ mark, d: `M 0 ${mark.px} H ${x.lengthPx}` })),
  ];
  /**
   * Joins the lines of one strength.
   *
   * @param isMajor - Which ones.
   * @returns Path data.
   */
  const join = (isMajor: boolean): string =>
    lines
      .filter(({ mark }) => mark.isMajor === isMajor)
      .map(({ d }) => d)
      .join(" ");
  return { minor: join(false), major: join(true) };
}
