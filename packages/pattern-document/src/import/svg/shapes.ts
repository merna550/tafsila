/** Turns the basic shapes of SVG into path data, so there is one reader for all of them (issue #551). */
import type { SvgShape, SvgShapeTag } from "../types";
import { numberList } from "./numbers";
import { readPath, type ReadPath } from "./path-data";
import { parseLength, PIXEL_MM } from "./units";

/** The attributes of a shape. */
type Attributes = SvgShape["attributes"];

/**
 * A length attribute in units of the file.
 *
 * @param text - The attribute; absent means 0.
 * @returns The number, or NaN when it cannot be read, which refuses the shape.
 */
function unitsOf(text: string | undefined): number {
  if (text === undefined) return 0;
  const length = parseLength(text);
  return length ? length.mm / PIXEL_MM : NaN;
}

/**
 * Path data of an ellipse.
 *
 * @param cx - Centre across.
 * @param cy - Centre down.
 * @param rx - Radius across.
 * @param ry - Radius down.
 * @returns The path, empty when a radius is not above 0.
 */
function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  if (rx <= 0 || ry <= 0) return "";
  const arc = `A${rx} ${ry} 0 0 1`;
  return `M${cx - rx} ${cy}${arc} ${cx + rx} ${cy}${arc} ${cx - rx} ${cy}Z`;
}

/**
 * Path data of a rectangle, perhaps with round corners.
 *
 * @param attributes - Its attributes.
 * @returns The path, empty when a side is not above 0.
 */
function rectPath(attributes: Attributes): string {
  const [x, y, w, h] = ["x", "y", "width", "height"].map((key) => unitsOf(attributes[key]));
  if (w! <= 0 || h! <= 0) return "";
  /**
   * One radius; without it the other one counts.
   *
   * @param key - The radius.
   * @param other - The other one.
   * @returns It in units of the file.
   */
  const radius = (key: "rx" | "ry", other: "rx" | "ry"): number => {
    const own = attributes[key] === "auto" ? undefined : attributes[key];
    return unitsOf(own ?? (attributes[other] === "auto" ? undefined : attributes[other]));
  };
  const rx = Math.min(radius("rx", "ry"), w! / 2);
  const ry = Math.min(radius("ry", "rx"), h! / 2);
  if (rx <= 0 || ry <= 0) return `M${x} ${y}h${w}v${h}h${-w!}Z`;
  const corner = `a${rx} ${ry} 0 0 1`;
  const [across, down] = [w! - 2 * rx, h! - 2 * ry];
  return [
    `M${x! + rx} ${y}h${across}${corner} ${rx} ${ry}v${down}${corner} ${-rx} ${ry}`,
    `h${-across}${corner} ${-rx} ${-ry}v${-down}${corner} ${rx} ${-ry}Z`,
  ].join("");
}

/**
 * Path data of a list of points.
 *
 * @param points - The attribute.
 * @param end - `Z` to close it.
 * @returns The path; one that cannot be read when the numbers do not make points.
 */
function pointsPath(points: string | undefined, end: "" | "Z"): string {
  const numbers = numberList(points ?? "");
  if (!numbers || numbers.length % 2 === 1) return "NaN";
  return numbers.length === 0 ? "" : `M${numbers.join(" ")}${end}`;
}

/** Path data of each shape. */
const PATH_DATA: Readonly<Record<SvgShapeTag, (attributes: Attributes) => string>> = {
  path: ({ d }) => d ?? "",
  polygon: ({ points }) => pointsPath(points, "Z"),
  polyline: ({ points }) => pointsPath(points, ""),
  line: ({ x1, y1, x2, y2 }) => `M${unitsOf(x1)} ${unitsOf(y1)}L${unitsOf(x2)} ${unitsOf(y2)}`,
  rect: rectPath,
  circle: ({ cx, cy, r }) => ellipsePath(unitsOf(cx), unitsOf(cy), unitsOf(r), unitsOf(r)),
  ellipse: ({ cx, cy, rx, ry }) => ellipsePath(unitsOf(cx), unitsOf(cy), unitsOf(rx), unitsOf(ry)),
};

/**
 * Reads a shape.
 *
 * @param shape - The shape as written.
 * @returns Its lines in its own units, or null when an attribute is not completely understood.
 */
export function readShape(shape: SvgShape): ReadPath | null {
  return readPath(PATH_DATA[shape.tag](shape.attributes));
}
