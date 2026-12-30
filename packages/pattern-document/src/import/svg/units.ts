/** Lengths of SVG and the true size of a file: how many mm one of its units is (issue #551). */
import type { SvgRoot } from "../types";
import { numberList } from "./numbers";

/** Millimetres in an inch. */
const INCH_MM = 25.4;
/** CSS pixels in an inch. */
const PIXELS_PER_INCH = 96;
/** Points in an inch. */
const POINTS_PER_INCH = 72;
/** Picas in an inch. */
const PICAS_PER_INCH = 6;
/** Millimetres in the unit `Q`. */
const QUARTER_MM = 0.25;
/** Millimetres in a centimetre. */
const CM_MM = 10;
/** Millimetres in one CSS pixel: the unit of a file that names none. */
export const PIXEL_MM = INCH_MM / PIXELS_PER_INCH;

/** Millimetres in the units that are a real size. */
const REAL_UNITS: ReadonlyMap<string, number> = new Map([
  ["mm", 1],
  ["cm", CM_MM],
  ["q", QUARTER_MM],
  ["in", INCH_MM],
  ["pt", INCH_MM / POINTS_PER_INCH],
  ["pc", INCH_MM / PICAS_PER_INCH],
]);

/** A length of the file. */
interface Length {
  /** Its size in mm; a pixel counts as 1/96 inch. */
  readonly mm: number;
  /** Whether it is written in a real unit. */
  readonly isReal: boolean;
}

/**
 * Reads a length.
 *
 * @param text - For example `21cm`.
 * @returns The length, or null for a percentage, a font unit or anything else.
 */
export function parseLength(text: string): Length | null {
  const trimmed = text.trim().toLowerCase();
  const unit = /[a-z]{0,2}$/.exec(trimmed)![0];
  const numbers = numberList(trimmed.slice(0, trimmed.length - unit.length));
  if (numbers?.length !== 1) return null;
  const real = REAL_UNITS.get(unit);
  if (real !== undefined) return { mm: numbers[0]! * real, isReal: true };
  return unit === "" || unit === "px" ? { mm: numbers[0]! * PIXEL_MM, isReal: false } : null;
}

/** The size of a file. */
export interface DrawingScale {
  /** The mm of one unit across. */
  readonly x: number;
  /** The mm of one unit down. */
  readonly y: number;
  /** Whether the file states it in a real unit. */
  readonly isKnown: boolean;
  /** The page, mm, when the file has one. */
  readonly page?: { readonly widthMm: number; readonly heightMm: number };
}

/**
 * A length of the root that can be a page side.
 *
 * @param text - The attribute.
 * @returns The length, or undefined when it is absent, unreadable or not above 0.
 */
function sideOf(text: string | undefined): Length | undefined {
  const length = text === undefined ? null : parseLength(text);
  return length && length.mm > 0 ? length : undefined;
}

/**
 * Width and height of the `viewBox`.
 *
 * @param text - The attribute.
 * @returns Both in units of the file, or undefined when it cannot be used.
 */
function viewBoxSize(text: string | undefined): readonly [number, number] | undefined {
  const numbers = text === undefined ? null : numberList(text);
  const [, , width, height] = numbers ?? [];
  if (numbers?.length !== "xywh".length || !width || !height || width < 0 || height < 0) return undefined;
  return [width, height];
}

/**
 * How many mm one unit is on each axis, following `preserveAspectRatio`.
 *
 * @param x - Across, when both axes are stretched on their own.
 * @param y - Down.
 * @param ratio - The attribute.
 * @returns Both.
 */
function aspect(x: number, y: number, ratio: string | undefined): readonly [number, number] {
  const words = (ratio ?? "").trim().split(/\s+/);
  if (words.includes("none")) return [x, y];
  const same = words.includes("slice") ? Math.max(x, y) : Math.min(x, y);
  return [same, same];
}

/**
 * The size of a file without a usable `viewBox`: one unit is a pixel.
 *
 * @param root - Attributes of its root.
 * @param isReal - Whether its sides are in a real unit.
 * @returns The scale. A `viewBox` that cannot be read may have meant another one, so then the size is not certain.
 */
function pixelScale(root: SvgRoot, isReal: boolean): DrawingScale {
  const width = sideOf(root.width);
  const height = sideOf(root.height);
  const page = width && height ? { page: { widthMm: width.mm, heightMm: height.mm } } : {};
  return { x: PIXEL_MM, y: PIXEL_MM, isKnown: isReal && root.viewBox === undefined, ...page };
}

/**
 * The true size of a file.
 *
 * @param root - Attributes of its root.
 * @returns The mm of one unit.
 */
export function drawingScale(root: SvgRoot): DrawingScale {
  const width = sideOf(root.width);
  const height = sideOf(root.height);
  const box = viewBoxSize(root.viewBox);
  const stated = [width, height].filter((side) => side !== undefined);
  const isKnown = stated.length > 0 && stated.every((side) => side.isReal);
  if (!box) return pixelScale(root, isKnown);
  const across = width && width.mm / box[0];
  const down = height && height.mm / box[1];
  const [x, y] = aspect(across ?? down ?? PIXEL_MM, down ?? across ?? PIXEL_MM, root.preserveAspectRatio);
  return { x, y, isKnown, page: { widthMm: box[0] * x, heightMm: box[1] * y } };
}
