/** The one table of line weights and dashes, for the editor screen, the SVG and the PDF (issue #550, decision 550). */

/** What a line of a pattern means. */
export type LineKind = "cut" | "stitch" | "construction" | "grain" | "notch" | "dart" | "fold";

/** How a line is drawn: in screen pixels, or on paper after {@link printWidthMm} and {@link printDashMm}. */
export interface LineStyle {
  /** Thickness. */
  readonly weight: number;
  /** Dash and gap lengths; empty for a solid line. */
  readonly dash: readonly number[];
}

/** Dash and gap of the stitch line. */
const STITCH_DASH = [7, 4] as const; // eslint-disable-line no-magic-numbers -- the approved dash, named here
/** Long dash, gap, short dash, gap: the usual centre line of technical drawings. */
const CENTRE_LINE_DASH = [14, 4, 2, 4] as const; // eslint-disable-line no-magic-numbers -- the approved dash, named here

/** The weights of the approved board `DrawStyle`: the cut line is the strongest, guides are the lightest. */
export const LINE_STYLES: Readonly<Record<LineKind, LineStyle>> = {
  cut: { weight: 2.4, dash: [] },
  stitch: { weight: 1.2, dash: STITCH_DASH },
  construction: { weight: 1, dash: CENTRE_LINE_DASH },
  grain: { weight: 1.6, dash: [] },
  notch: { weight: 1.8, dash: [] },
  dart: { weight: 1.6, dash: [] },
  fold: { weight: 1.8, dash: [] },
};

/** One screen unit of {@link LINE_STYLES} on paper, in mm: the cut line prints 0.36 mm wide. */
export const PRINT_MM_PER_UNIT = 0.15;

/**
 * Printed thickness of a line.
 *
 * @param kind - The line.
 * @returns The width in mm.
 */
export function printWidthMm(kind: LineKind): number {
  return LINE_STYLES[kind].weight * PRINT_MM_PER_UNIT;
}

/**
 * Printed dash of a line.
 *
 * @param kind - The line.
 * @returns Dash and gap lengths in mm; empty for a solid line.
 */
export function printDashMm(kind: LineKind): number[] {
  return LINE_STYLES[kind].dash.map((length) => length * PRINT_MM_PER_UNIT);
}
