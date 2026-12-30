/** SVG files that try to do harm, for the import tests (issue #551). They point only at `evil.test`, a name that never exists. */
import { gzipSync } from "node:zlib";

const NAMESPACES = [
  'xmlns="http://www.w3.org/2000/svg"',
  'xmlns:xlink="http://www.w3.org/1999/xlink"',
  'xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"',
].join(" ");
/** One piece. */
export const SQUARE = '<rect width="100" height="100"/>';
/** Most levels, the root included, and most elements a file may have. */
export const MOST_LEVELS = 64;
export const MOST_ELEMENTS = 20_000;
/** Largest file. */
const MOST_BYTES = 2_000_000;
/** Far above each limit, but in a file of an allowed size. */
const BOMB_BYTES = 20_000_000;
const LOW_TOWER_LEVELS = 1000;
const TOWER_LEVELS = 30_000;
const FLOOD_ELEMENTS = 460_000;
const TEN = 10;

/**
 * Repeats a text.
 *
 * @param text - The text.
 * @param count - How often.
 * @returns The long text.
 */
const times = (text: string, count: number): string => text.repeat(count);

/**
 * A file in mm.
 *
 * @param content - Its elements.
 * @param rootAttributes - More attributes of the root.
 * @returns The file.
 */
export function svg(content: string, rootAttributes = ""): string {
  return `<svg ${NAMESPACES} width="500mm" height="500mm" viewBox="0 0 500 500" ${rootAttributes}>${content}</svg>`;
}

/**
 * A square inside groups inside each other.
 *
 * @param levels - Depth of the square; the root is level 1.
 * @returns The file.
 */
export function nested(levels: number): string {
  return svg(`${"<g>".repeat(levels - 2)}${SQUARE}${"</g>".repeat(levels - 2)}`);
}

/**
 * A square and many empty elements.
 *
 * @param elements - Number of elements, the root included.
 * @returns The file.
 */
export function crowded(elements: number): string {
  return svg(`${SQUARE}${"<g/>".repeat(elements - 2)}`);
}

/** Everything in SVG that runs or loads something. */
export const EVERY_ACTIVE_ELEMENT = `<?xml version="1.0"?>
<?xml-stylesheet type="text/css" href="https://evil.test/style.css"?>
<?xml-stylesheet type="text/xsl" href="https://evil.test/sheet.xsl"?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "https://evil.test/svg11.dtd">
${svg(
  `<script>window.hacked = 1; alert(1)</script>
  <script href="https://evil.test/a.js"/><script xlink:href="https://evil.test/b.js"/>
  <script xmlns="http://www.w3.org/1999/xhtml">window.hacked = 2</script>
  <style>@import url(https://evil.test/c.css); * { background: url(https://evil.test/d.png) }</style>
  <foreignObject width="99" height="99"><body xmlns="http://www.w3.org/1999/xhtml"
    onload="window.hacked=3"><iframe src="javascript:parent.hacked=4"/><img src="https://evil.test/e.png"
    onerror="window.hacked=5"/><video src="https://evil.test/f.mp4" autoplay=""/></body></foreignObject>
  <image href="https://evil.test/g.png" width="9" height="9" onerror="window.hacked=6"/>
  <use href="https://evil.test/h.svg#x"/>
  <svg onload="window.hacked=7"><rect width="400" height="400"/></svg>
  <text>hello</text>
  <filter id="f"><feImage href="https://evil.test/i.png"/></filter>
  <a href="javascript:window.hacked=8"><g onclick="window.hacked=9">
    <rect width="100" height="100" fill="url(https://evil.test/j.svg#p)" filter="url(#f)" onmouseover="window.hacked=10">
      <animate attributeName="width" to="999" begin="0s" onbegin="window.hacked=11"/>
      <set attributeName="onmouseover" to="window.hacked=12"/>
    </rect></g></a>`,
  'onload="window.hacked=13" onerror="window.hacked=14"',
)}`;

/**
 * A square at a place.
 *
 * @param x - Its place.
 * @param attributes - More attributes.
 * @param content - What is inside.
 * @returns The element.
 */
const named = (x: string, attributes: string, content = ""): string =>
  `<rect x="${x}" width="50" height="50" ${attributes}>${content}</rect>`;

/** Names that look like something else. */
export const MISLEADING_NAMES = svg(
  [
    named("0", "", "<title>&lt;img src=x onerror=hacked=1&gt;</title>"),
    named("60", 'inkscape:label="fro\u202Etac\u2066.exe" id="other"'),
    named("120", 'id="__proto__"'),
    `<g inkscape:label="Back">${named("180", 'id="rect12"')}</g>`,
    named("240", 'id="Sleeve"'),
  ].join(""),
);

/** Shapes a drawing program does not show, and two whose place is written in CSS. */
export const UNSEEN_SHAPES = svg(
  [
    SQUARE,
    '<g display="none"><rect x="200" width="100" height="100"/></g>',
    '<rect x="200" width="100" height="100" style="fill:red; display : none"/>',
    '<defs><rect x="200" width="100" height="100"/></defs>',
    '<symbol id="s"><rect x="200" width="100" height="100"/></symbol>',
    '<clipPath id="c"><rect x="200" width="100" height="100"/></clipPath>',
    '<mask id="m"><rect x="200" width="100" height="100"/></mask>',
    '<rect xmlns="http://other.test" x="200" width="100" height="100"/>',
    '<rect x="200" width="100" height="100" style="/**/transform: scale(2)"/>',
    '<rect x="200" width="100" height="100" transform="rotate(5)" transform-origin="center"/>',
  ].join(""),
);

/** An entity that grows tenfold on each level. */
const BOMB_LEVELS = [..."abcdefgh"]
  .map((name, i) => `<!ENTITY ${"bcdefghi"[i]} "${times(["&", name, ";"].join(""), TEN)}">`)
  .join("");
const ENTITY_BOMB = `<!DOCTYPE svg [<!ENTITY a "aaaaaaaaaa">${BOMB_LEVELS}]>${svg("<text>&i;</text>")}`;
/** A copy of two copies of two copies. */
const USE_BOMB = svg(
  Array.from({ length: 30 }, (_, i) => `<g id="u${i + 1}"><use href="#u${i}"/><use href="#u${i}"/></g>`).join(
    "",
  ),
);
/** An element with as many attributes, or name spaces, as fit in the file. */
const FLOOD_ATTRIBUTES = Array.from({ length: 150_000 }, (_, i) => `a${i}=""`).join(" ");
const FLOOD_NAMESPACES = Array.from({ length: 90_000 }, (_, i) => `xmlns:a${i}="b"`).join(" ");
/** The two floods and their codes: the parser of Chromium gives up on the first by itself and reads the second. */
export const FLOODS: readonly (readonly [content: string, code: string | undefined])[] = [
  [svg(`<g ${FLOOD_ATTRIBUTES}/>${SQUARE}`), "IMPORT_NOT_SVG"],
  [svg(`<g ${FLOOD_NAMESPACES}/>${SQUARE}`), undefined],
];
/** A drawing with a style sheet that moves something. */
export const STYLED = svg(`<style>.a{transform:scale(2)}</style><g class="a">${SQUARE}</g>`);
/** A group and two shapes that are read although no program shows them, and one that is only pale. */
export const UNSEEN_BY_STYLE = svg(
  [
    SQUARE,
    '<g visibility="hidden"><rect x="120" width="100" height="100"/></g>',
    '<rect x="240" width="100" height="100" style="opacity:0"/>',
    '<rect y="120" width="100" height="100" opacity="0.5"/>',
  ].join(""),
);
/** Style sheets inside each other around much text: each one must be read once, not again on every level. */
const SHEET_LEVELS = 60;
const SHEET_TEXT = 1_900_000;
export const NESTED_SHEETS = svg(
  `${SQUARE}${times("<style>", SHEET_LEVELS)}${times(";", SHEET_TEXT)}${times("</style>", SHEET_LEVELS)}`,
);
/** A file whose root has its size on the web page in CSS, as many programs write it. */
export const SIZED_BY_CSS = svg(SQUARE, 'style="width:100%;height:auto"');
/** A strip with more corners than the editor can work with. */
const CORNERS = Array.from({ length: 2100 }, (_, i) => `${i / TEN} ${i % 2}`).join(" ");
const TRACED = svg(`<polygon points="${CORNERS} 210 50 0 50"/>`);
/** A web page that is called an SVG. */
const WEB_PAGE = '<html xmlns="http://www.w3.org/1999/xhtml"><script>window.hacked=1</script></html>';

/** Files that must be refused: what they are, the code, and the content. */
export const REFUSED: readonly (readonly [name: string, code: string, content: string | Buffer])[] = [
  ["an entity bomb", "IMPORT_HAS_ENTITIES", ENTITY_BOMB],
  [
    "an entity that names a file",
    "IMPORT_HAS_ENTITIES",
    `<!DOCTYPE svg [<!ENTITY a SYSTEM "file:///etc/passwd">]>${svg("<title>&a;</title>")}`,
  ],
  ["a compressed bomb", "IMPORT_COMPRESSED", gzipSync(" ".repeat(BOMB_BYTES))],
  ["a file over 2 MB", "IMPORT_TOO_LARGE", " ".repeat(MOST_BYTES + 1)],
  ["one level too deep", "IMPORT_TOO_COMPLEX", nested(MOST_LEVELS + 1)],
  ["a tower of 1,000 levels", "IMPORT_TOO_COMPLEX", nested(LOW_TOWER_LEVELS)],
  // The parser of Chromium stops first and reports it as broken XML.
  ["a tower of 30,000 levels", "IMPORT_NOT_SVG", nested(TOWER_LEVELS)],
  ["one element too many", "IMPORT_TOO_COMPLEX", crowded(MOST_ELEMENTS + 1)],
  ["half a million elements", "IMPORT_TOO_COMPLEX", crowded(FLOOD_ELEMENTS)],
  ["copies of copies", "IMPORT_NO_PIECES", USE_BOMB],
  ["thousands of traced corners", "IMPORT_TOO_COMPLEX", TRACED],
  ["a picture with another name", "IMPORT_NOT_SVG", Buffer.from("89504e470d0a1a0a", "hex")],
  ["a web page", "IMPORT_NOT_SVG", WEB_PAGE],
  ["broken XML that starts well", "IMPORT_NOT_SVG", svg(SQUARE).replace("</svg>", "<g></svg>")],
  ["a drawing without the SVG namespace", "IMPORT_NOT_SVG", `<svg>${SQUARE}</svg>`],
  ["an empty file", "IMPORT_NOT_SVG", ""],
  ["numbers without an end", "IMPORT_NO_PIECES", svg('<path d="M0 0H1e999V5Z"/>')],
  ["a drawing of kilometres", "IMPORT_OUT_OF_RANGE", svg('<path d="M0 0H1e9V1e9H0Z"/>')],
];
