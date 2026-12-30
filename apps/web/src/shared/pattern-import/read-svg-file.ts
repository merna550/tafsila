/**
 * The only place that sees the elements of an imported file (issue #551, decision 551). The text goes to `DOMParser` as
 * XML and nowhere else; the parsed document is never attached to the page, copied into it or drawn. What leaves this file
 * is plain data: the attributes that describe a line, as text, and short cleaned names.
 */
import {
  cleanName,
  IMPORT_FILE_LIMITS,
  ImportError,
  type SvgFileData,
  type SvgGroup,
  type SvgShape,
  type SvgShapeTag,
} from "@tafsila/pattern-document";
import {
  CSS_TRANSFORM,
  hidesByStyle,
  isUnseenElement,
  movesByStyle,
  reshapesByStyle,
  sheetMatters,
} from "./svg-style";
import { readSvgText, type ChosenFile } from "./svg-text";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
// eslint-disable-next-line sonarjs/no-clear-text-protocols -- the name of a namespace, never requested
const INKSCAPE_NAMESPACE = "http://www.inkscape.org/namespaces/inkscape";

/** The attributes that describe the form of each shape; no other attribute is passed on. */
const FORM_ATTRIBUTES: Readonly<Record<SvgShapeTag, readonly string[]>> = {
  path: ["d"],
  polygon: ["points"],
  polyline: ["points"],
  line: ["x1", "y1", "x2", "y2"],
  rect: ["x", "y", "width", "height", "rx", "ry"],
  circle: ["cx", "cy", "r"],
  ellipse: ["cx", "cy", "rx", "ry"],
};
/** Elements whose content is drawn in place. Everything not named in this file is skipped with its content. */
const CONTAINERS: ReadonlySet<string> = new Set(["g", "a", "switch"]);
/** Elements that are only counted, so the user is told. */
const COUNTED: ReadonlyMap<string, keyof SvgFileData["leftOut"]> = new Map([
  ["text", "texts"],
  ["image", "images"],
  ["use", "copies"],
  ["svg", "copies"],
] as const);
/** Attributes of the root that say its size. */
const ROOT_ATTRIBUTES = ["width", "height", "viewBox", "preserveAspectRatio"] as const;

/** Ids drawing programs make up: they are no name for a piece. */
const MADE_UP_ID = /^(?:svg|path|rect|g|layer|polygon|polyline|line|circle|ellipse)?[\s_-]*\d*$/i;

/** An element still to be read. */
interface Todo {
  /** The element. */
  readonly element: Element;
  /** Index of the group around it. */
  readonly group: number;
  /** Name of the nearest group that has one. */
  readonly groupName: string | undefined;
}

/**
 * Parses the text as XML. A parsed document runs no script and loads nothing.
 *
 * @param text - The checked text.
 * @returns The root.
 * @throws {ImportError} IMPORT_NOT_SVG for broken XML or another kind of document.
 */
function parsedRoot(text: string): Element {
  const parsed = new DOMParser().parseFromString(text, "image/svg+xml");
  const root = parsed.documentElement;
  // Browsers report an error as an element, some of them inside the half they could read.
  const isBroken = parsed.getElementsByTagNameNS("*", "parsererror").length > 0;
  if (isBroken || root.localName !== "svg" || root.namespaceURI !== SVG_NAMESPACE)
    throw new ImportError("IMPORT_NOT_SVG");
  return root;
}

/**
 * The element after another one in document order, with the change of depth on the way.
 *
 * @param element - The element.
 * @param root - Where the walk ends.
 * @returns The next element and how many levels deeper it is, or null at the end.
 */
function nextElement(element: Element, root: Element): readonly [Element, number] | null {
  if (element.firstElementChild) return [element.firstElementChild, 1];
  let current: Element | null = element;
  let levels = 0;
  while (current && current !== root) {
    if (current.nextElementSibling) return [current.nextElementSibling, levels];
    current = current.parentElement;
    levels -= 1;
  }
  return null;
}

/**
 * Refuses a file with too many elements or too deep a nesting. It walks step by step, because a call per level could fill
 * the stack.
 *
 * @param root - The root.
 * @throws {ImportError} IMPORT_TOO_COMPLEX.
 */
function assertSmallTree(root: Element): void {
  let depth = 1;
  let count = 0;
  let next: readonly [Element, number] | null = [root, 0];
  while (next) {
    count += 1;
    depth += next[1];
    if (count > IMPORT_FILE_LIMITS.elements || depth > IMPORT_FILE_LIMITS.depth)
      throw new ImportError("IMPORT_TOO_COMPLEX");
    next = nextElement(next[0], root);
  }
}

/**
 * Picks attributes by name.
 *
 * @param element - The element.
 * @param names - The names.
 * @returns The ones it has, as written.
 */
function pick(element: Element, names: readonly string[]): Record<string, string> {
  const pairs = names.map((name) => [name, element.getAttribute(name)] as const);
  return Object.fromEntries(pairs.filter((pair): pair is readonly [string, string] => pair[1] !== null));
}

/**
 * Whether the drawing program does not show an element.
 *
 * @param element - The element.
 * @returns True for `display: none`.
 */
function isHidden(element: Element): boolean {
  return element.getAttribute("display")?.trim() === "none" || hidesByStyle(element.getAttribute("style"));
}

/**
 * Whether an element is read although a drawing program does not show it, or shows only some of its content.
 *
 * @param element - The element.
 * @returns True when the user must be told.
 */
function isUnseen(element: Element): boolean {
  const [style, visibility, opacity] = ["style", "visibility", "opacity"].map((name) =>
    element.getAttribute(name),
  );
  return isUnseenElement({ style: style!, visibility: visibility!, opacity: opacity! });
}

/**
 * Counts an element whose lines are read although it is not, or not fully, seen.
 *
 * @param element - The element.
 * @returns 1 for a shape or a group that is unseen.
 */
function unseenCount(element: Element): number {
  const { localName } = element;
  const isRead = Object.hasOwn(FORM_ATTRIBUTES, localName) || CONTAINERS.has(localName);
  return isRead && isUnseen(element) ? 1 : 0;
}

/**
 * The transform of an element.
 *
 * @param element - The element.
 * @returns The attribute as an entry, a mark for one written in CSS, or nothing.
 */
function transformOf(element: Element): Pick<SvgGroup, "transform"> {
  if (reshapesByStyle(element.getAttribute("style")) || element.hasAttribute("transform-origin"))
    return { transform: CSS_TRANSFORM };
  return pick(element, ["transform"]);
}

/**
 * The name an element carries: its layer label, its title, or an id somebody chose.
 *
 * @param element - The element.
 * @returns The cleaned name, if it has one.
 */
function nameOf(element: Element): string | undefined {
  const title = [...element.children].find((child) => child.localName === "title")?.textContent;
  const id = element.id;
  return (
    cleanName(element.getAttributeNS(INKSCAPE_NAMESPACE, "label") ?? undefined) ??
    cleanName(title ?? undefined) ??
    (MADE_UP_ID.test(id) ? undefined : cleanName(id))
  );
}

/**
 * Reads the attributes of a shape.
 *
 * @param todo - The shape and what is around it.
 * @param tag - Which shape.
 * @returns The shape.
 */
function toShape({ element, group, groupName }: Todo, tag: SvgShapeTag): SvgShape {
  const name = nameOf(element) ?? groupName;
  return {
    tag,
    group,
    attributes: pick(element, FORM_ATTRIBUTES[tag]),
    ...transformOf(element),
    ...(element.id ? { id: element.id } : {}),
    ...(name === undefined ? {} : { name }),
  };
}

/**
 * The text written directly in an element. `textContent` would add the text of everything inside, so style sheets in
 * style sheets would be read again on every level.
 *
 * @param element - The element.
 * @returns Its own text.
 */
function ownText(element: Element): string {
  const texts = [...element.childNodes].filter(
    ({ nodeType }) => nodeType === Node.TEXT_NODE || nodeType === Node.CDATA_SECTION_NODE,
  );
  return texts.map((node) => node.nodeValue ?? "").join("");
}

/**
 * Counts the CSS that may change what the drawing looks like: style sheets inside it and outside it, and a size or
 * invisibility of the root. Most files have a sheet that only sets colours; it does not count.
 *
 * @param root - The root.
 * @returns Their number.
 */
function countStyles(root: Element): number {
  const inside = [...root.getElementsByTagNameNS("*", "style")].filter((sheet) =>
    sheetMatters(ownText(sheet)),
  );
  const outside = [...root.ownerDocument.childNodes].filter(({ nodeName }) => nodeName === "xml-stylesheet");
  const own = reshapesByStyle(root.getAttribute("style")) || isUnseen(root) || isHidden(root);
  return inside.length + outside.length + (own ? 1 : 0);
}

/**
 * Walks the drawing and collects its shapes and groups.
 *
 * @param root - The root.
 * @returns The plain data.
 */
function collect(root: Element): SvgFileData {
  const groups: SvgGroup[] = [];
  const shapes: SvgShape[] = [];
  const leftOut = { texts: 0, images: 0, copies: 0, styles: countStyles(root) };
  const open: Todo[] = [];
  /**
   * Puts the children of an element on the list, so that the first one is read next.
   *
   * @param element - The element.
   * @param group - Index of its group.
   * @param groupName - The nearest name.
   */
  const enter = (element: Element, group: number, groupName: string | undefined): void => {
    for (let child = element.lastElementChild; child; child = child.previousElementSibling)
      open.push({ element: child, group, groupName });
  };
  enter(root, -1, undefined);
  for (let todo = open.pop(); todo; todo = open.pop()) {
    const { element, group, groupName } = todo;
    const tag = element.localName;
    if (element.namespaceURI !== SVG_NAMESPACE || isHidden(element)) continue;
    leftOut.styles += unseenCount(element);
    const counted = COUNTED.get(tag);
    if (counted) leftOut[counted] += 1;
    else if (Object.hasOwn(FORM_ATTRIBUTES, tag)) shapes.push(toShape(todo, tag as SvgShapeTag));
    else if (CONTAINERS.has(tag)) {
      groups.push({ parent: group, ...transformOf(element) });
      enter(element, groups.length - 1, nameOf(element) ?? groupName);
    }
  }
  return { root: pick(root, ROOT_ATTRIBUTES), groups, shapes, leftOut };
}

/**
 * Reads a chosen SVG file as plain data. The file never leaves the device, and nothing of it enters the page.
 *
 * @param file - The file.
 * @returns Its shapes, ready for the editor worker.
 * @throws {ImportError} When it is not an SVG drawing or passes a limit.
 */
export async function readSvgFile(file: ChosenFile): Promise<SvgFileData> {
  const root = parsedRoot(await readSvgText(file));
  assertSmallTree(root);
  // A transform of the root itself is drawn by browsers but not by every program: its shapes would have an unsure size.
  const { groups, shapes, ...data } = collect(root);
  const isMoved =
    root.hasAttribute("transform") ||
    root.hasAttribute("transform-origin") ||
    movesByStyle(root.getAttribute("style"));
  if (!isMoved) return { groups, shapes, ...data };
  return { ...data, groups, shapes: shapes.map((shape) => ({ ...shape, transform: CSS_TRANSFORM })) };
}
