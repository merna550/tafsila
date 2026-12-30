/** Builds the plain data of an SVG file for tests; the page's own parser needs a browser and is tested there (issue #551). */
import type { SvgFileData, SvgRoot, SvgShape, SvgShapeTag } from "../import/types";

/** One shape for {@link fileOf}: the element, its attributes and what places and names it. */
export type TestShape = readonly [
  tag: SvgShapeTag,
  attributes: SvgShape["attributes"],
  extra?: Partial<Pick<SvgShape, "group" | "id" | "name" | "transform">>,
];

/** A root whose units are mm. */
export const MM_ROOT: SvgRoot = { width: "1000mm", height: "1000mm", viewBox: "0 0 1000 1000" };

/**
 * A file with some shapes.
 *
 * @param shapes - The shapes.
 * @param root - The root; mm by default.
 * @param groups - The groups.
 * @returns The data.
 */
export function fileOf(
  shapes: readonly TestShape[],
  root: SvgRoot = MM_ROOT,
  groups: SvgFileData["groups"] = [],
): SvgFileData {
  return {
    root,
    groups,
    shapes: shapes.map(([tag, attributes, extra]) => ({ tag, attributes, group: -1, ...extra })),
    leftOut: { texts: 0, images: 0, copies: 0, styles: 0 },
  };
}

/** Finds the elements that draw a line in the text our own renderer writes. */
const ELEMENT = /<(path|rect) ([^>]*)>/g;
/** One attribute in that text. */
const ATTRIBUTE = / ([a-zA-Z-]+)="([^"]*)"/g;

/**
 * The attributes of one element of our own renderer.
 *
 * @param text - The text between the name and the bracket.
 * @returns Values by name.
 */
function attributesOf(text: string): Record<string, string> {
  return Object.fromEntries([...` ${text}`.matchAll(ATTRIBUTE)].map(([, key, value]) => [key!, value!]));
}

/**
 * Reads an SVG of our own renderer without a browser. Only for that text: it is no XML parser.
 *
 * @param svg - The text of `renderPrintSheet`.
 * @returns The data.
 */
export function ownFileOf(svg: string): SvgFileData {
  const root = attributesOf(/<svg ([^>]*)>/.exec(svg)![1]!);
  const shapes = [...svg.matchAll(ELEMENT)].map(([, tag, text]): TestShape => {
    const { id, ...attributes } = attributesOf(text!);
    return [tag as SvgShapeTag, attributes, id === undefined ? {} : { id }];
  });
  return fileOf(shapes, root);
}
