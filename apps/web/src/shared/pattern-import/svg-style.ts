/**
 * Finds CSS that would hide, move or reshape something (issue #551). It is never applied: a shape it touches is counted as
 * unreadable, because a guess would put a line in the wrong place.
 */

/** Stands for a transform that is written in CSS. No transform function has this name, so the shape is unreadable. */
export const CSS_TRANSFORM = "css";

/** Properties that change the place, the size or the form of a shape. */
const SHAPING: ReadonlySet<string> = new Set([
  ...["transform", "transform-origin", "transform-box", "translate", "rotate", "scale", "zoom"],
  ...["offset", "offset-path", "offset-distance", "offset-position", "offset-anchor", "offset-rotate"],
  ...["d", "x", "y", "cx", "cy", "r", "rx", "ry", "width", "height", "all"],
]);

/** The name of a property and its value. */
type Declaration = readonly [property: string, value: string];

/**
 * Splits CSS into declarations.
 *
 * @param css - A `style` attribute or a style sheet.
 * @returns The declarations without vendor prefixes, or null when comments or escapes could hide one.
 */
function declarationsOf(css: string): Declaration[] | null {
  if (css.includes("/*") || css.includes("\\")) return null;
  return css.split(/[;{}]/).flatMap((part): Declaration[] => {
    const colon = part.indexOf(":");
    if (colon < 0) return [];
    const property = part.slice(0, colon).trim().toLowerCase();
    return [
      [
        property.replace(/^-(?:webkit|moz|ms|o)-/, ""),
        part
          .slice(colon + 1)
          .trim()
          .toLowerCase(),
      ],
    ];
  });
}

/**
 * Whether a `style` attribute hides its element.
 *
 * @param style - The attribute.
 * @returns True for `display: none`.
 */
export function hidesByStyle(style: string | null): boolean {
  const declarations = declarationsOf(style ?? "") ?? [];
  return declarations.some(([property, value]) => property === "display" && value.startsWith("none"));
}

/**
 * Whether a `style` attribute moves or reshapes its element, or cannot be read.
 *
 * @param style - The attribute.
 * @returns True when the numbers of the attributes are not the whole truth.
 */
export function reshapesByStyle(style: string | null): boolean {
  const declarations = declarationsOf(style ?? "");
  return !declarations || declarations.some(([property]) => SHAPING.has(property));
}

/**
 * Whether a style sheet may hide, move or reshape something. An `@import` is never loaded, so it counts too.
 *
 * @param css - The text of the sheet.
 * @returns True when the drawing may look different from what is read.
 */
export function sheetMatters(css: string): boolean {
  const declarations = declarationsOf(css);
  if (!declarations || /@import/i.test(css)) return true;
  return declarations.some(([property]) => property === "display" || SHAPING.has(property));
}
