// Generates the brand part of packages/ui/src/tokens.css from docs/design-system/tokens.json (issue #80).
// Usage: node scripts/gen-tokens.mjs          (rewrite tokens.css)
//        node scripts/gen-tokens.mjs --check  (fail when tokens.css is out of date)
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const TOKENS_JSON = "docs/design-system/tokens.json";
const TOKENS_CSS = "packages/ui/src/tokens.css";
export const BEGIN = "/* BEGIN GENERATED */";
export const END = "/* END GENERATED */";
export const WORKSHOP_BEGIN = "/* BEGIN GENERATED WORKSHOP */";
export const WORKSHOP_END = "/* END GENERATED WORKSHOP */";
export const EDITOR_BEGIN = "/* BEGIN GENERATED EDITOR */";
export const EDITOR_END = "/* END GENERATED EDITOR */";

/** Hover shade of primary: not in tokens.json, so it lives here and the contrast test covers it. */
export const DERIVED = { "primary-hover": "#0A5651" };

/** CSS colour role -> approved token name (the issue's mapping table). */
export const COLOR_ROLES = {
  background: "surface",
  surface: "surface-raised",
  "surface-hover": "surface-sunken",
  line: "line",
  border: "border-strong",
  text: "ink",
  muted: "ink-muted",
  primary: "primary",
  "on-primary": "on-primary",
  "primary-soft": "primary-soft",
  accent: "accent",
  "on-accent": "on-accent",
  "accent-soft": "accent-soft",
  saffron: "saffron",
  success: "success",
  warning: "warning",
  danger: "danger",
  focus: "focus-ring",
  info: "primary",
};

/** Brand type style -> Tailwind text size name. */
export const TEXT_SIZES = {
  caption: "xs",
  "body-sm": "sm",
  body: "base",
  heading: "lg",
  title: "xl",
  display: "2xl",
};

/** Brand radius token -> Tailwind radius name. */
const RADII = { "radius-sm": "sm", "radius-md": "md", "radius-lg": "lg" };

/**
 * Converts a pixel string to rem.
 *
 * @param {string} px - Value like "17px".
 * @returns {string} Value like "1.0625rem".
 */
export function toRem(px) {
  return `${Number.parseFloat(px) / 16}rem`;
}

/**
 * Finds a token by name in a flat list, following "{other}" references.
 *
 * @param {{name: string, value: string}[]} list - Tokens of one group.
 * @param {string} name - Token name.
 * @returns {string} The resolved value.
 */
export function resolve(list, name) {
  const token = list.find((entry) => entry.name === name);
  if (!token) throw new Error(`tokens.json has no token "${name}"`);
  const ref = /^\{(.+)\}$/.exec(token.value);
  return ref ? resolve(list, ref[1]) : token.value;
}

/**
 * Builds the colour lines of the generated block.
 *
 * @param {object} json - Parsed tokens.json.
 * @returns {string[]} CSS declarations.
 */
function colorLines(json) {
  const list = json.color.tokens;
  const lines = ["--color-*: initial;", ...brandColorLines(list, DERIVED["primary-hover"])];
  // order stage, late-payment and soft status fills mean the same in every theme, so they are not themed
  for (const { name } of list.filter((entry) =>
    /^(order|late|success-soft|warning-soft|danger-soft)/.test(entry.name),
  )) {
    lines.push(`--color-${name}: ${resolve(list, name).toLowerCase()};`);
  }
  return [...lines, ...namedColorLines(json.editor.themes.light.tokens, /^draw-/)];
}

/**
 * Builds colour lines for the tokens whose variable has the name of the token.
 *
 * @param {{name: string, value: string}[]} list - Tokens of one theme.
 * @param {RegExp} pattern - Which tokens to write.
 * @returns {string[]} CSS declarations.
 */
function namedColorLines(list, pattern) {
  return list
    .filter(({ name }) => pattern.test(name))
    .map(({ name }) => `--color-${name}: ${resolve(list, name).toLowerCase()};`);
}

/**
 * Builds the brand colour roles (the ones a theme may override) from one token list.
 *
 * @param {{name: string, value: string}[]} list - Tokens of one theme.
 * @param {string} primaryHover - Hover shade of primary for that theme.
 * @returns {string[]} CSS declarations.
 */
function brandColorLines(list, primaryHover) {
  const lines = [];
  for (const [role, token] of Object.entries(COLOR_ROLES)) {
    lines.push(`--color-${role}: ${resolve(list, token).toLowerCase()};`);
    if (role === "primary") lines.push(`--color-primary-hover: ${primaryHover.toLowerCase()};`);
  }
  return lines;
}

/**
 * Builds the font, type scale, radius and shadow lines of the generated block.
 *
 * @param {object} json - Parsed tokens.json.
 * @returns {string[]} CSS declarations.
 */
function shapeLines(json) {
  const family = json.type.families.sans;
  const fallback = family.replace(/^"IBM Plex Sans Arabic",\s*/, "");
  // --font-plex is optional: the web app declares the family by name in fonts.css, so the fallback applies.
  const stack = `var(--font-plex, "IBM Plex Sans Arabic"), ${fallback}`;
  const lines = [`--font-sans: ${stack};`, `--font-latin: ${stack};`, "--text-*: initial;"];
  const styles = json.type.groups.flatMap((group) => group.styles);
  for (const [style, size] of Object.entries(TEXT_SIZES)) {
    const found = styles.find((entry) => entry.name === style);
    if (!found) throw new Error(`tokens.json has no type style "${style}"`);
    lines.push(
      `--text-${size}: ${toRem(found.fontSize)};`,
      `--text-${size}--line-height: ${toRem(found.lineHeight)};`,
    );
  }
  lines.push("--radius-*: initial;");
  for (const [token, name] of Object.entries(RADII))
    lines.push(`--radius-${name}: ${resolve(json.radius.tokens, token)};`);
  lines.push("--shadow-*: initial;");
  for (const entry of json.shadow.tokens) lines.push(`--${entry.name}: ${entry.value};`);
  return lines;
}

/**
 * Builds the generated block (markers included) from tokens.json.
 *
 * @param {object} json - Parsed tokens.json.
 * @returns {string} The block, indented for the theme body.
 */
export function buildBlock(json) {
  const body = [...colorLines(json), ...shapeLines(json)].map((line) => `  ${line}`);
  return [`  ${BEGIN}`, ...body, `  ${END}`].join("\n");
}

/**
 * Builds the scoped workshop theme block (markers included) from tokens.json.
 *
 * The scope overrides only the brand roles, so everything outside `data-brand="workshop"`
 * keeps the base theme. It also paints the scope itself, because a variable change alone
 * would leave the page background and text colour of the surrounding body.
 *
 * @param {object} json - Parsed tokens.json.
 * @returns {string} The block, at the top level of the stylesheet.
 */
export function buildWorkshopBlock(json) {
  const { selector, color, primaryHover, fontHeading } = json.workshop;
  const body = brandColorLines(color.tokens, primaryHover).map((line) => `  ${line}`);
  const heading = `var(--font-alexandria, "${fontHeading}"), var(--font-sans)`;
  return [
    WORKSHOP_BEGIN,
    `${selector} {`,
    ...body,
    "  background-color: var(--color-background);",
    "  color: var(--color-text);",
    "}",
    `${selector} :is(h1, h2, h3, h4) {`,
    `  font-family: ${heading};`,
    "}",
    WORKSHOP_END,
  ].join("\n");
}

/**
 * Builds the dark and light theme blocks of the pattern editor (markers included), issue #550.
 *
 * Comes after the workshop block, so it wins on an element that carries both attributes.
 *
 * @param {object} json - Parsed tokens.json.
 * @returns {string} The blocks, at the top level of the stylesheet.
 */
export function buildEditorBlock(json) {
  const { selector, themes } = json.editor;
  const blocks = Object.entries(themes).flatMap(([name, { tokens, primaryHover }]) => [
    `[${selector}="${name}"] {`,
    ...[
      ...brandColorLines(tokens, primaryHover),
      ...namedColorLines(tokens, /^(draw-|(success|warning|danger)-soft$)/),
      `color-scheme: ${name};`,
      "background-color: var(--color-background);",
      "color: var(--color-text);",
    ].map((line) => `  ${line}`),
    "}",
  ]);
  return [EDITOR_BEGIN, ...blocks, EDITOR_END].join("\n");
}

/**
 * Replaces the text from one marker to another, markers included, with a new block.
 *
 * @param {string} css - Current tokens.css.
 * @param {string} begin - Start marker.
 * @param {string} end - End marker.
 * @param {string} block - Replacement text (with its own markers).
 * @returns {string} Updated css.
 */
function replaceBetween(css, begin, end, block) {
  const start = css.indexOf(begin);
  const stop = css.indexOf(end);
  if (start < 0 || stop < start) throw new Error(`tokens.css is missing the ${begin} / ${end} markers`);
  const lineStart = css.lastIndexOf("\n", start) + 1;
  return css.slice(0, lineStart) + block + css.slice(stop + end.length);
}

/**
 * Replaces the generated blocks (base, workshop and editor themes) inside a tokens.css text.
 *
 * @param {string} css - Current tokens.css.
 * @param {object} json - Parsed tokens.json.
 * @returns {string} Updated css.
 */
export function applyBlock(css, json) {
  const base = replaceBetween(css, BEGIN, END, buildBlock(json));
  const workshop = replaceBetween(base, WORKSHOP_BEGIN, WORKSHOP_END, buildWorkshopBlock(json));
  return replaceBetween(workshop, EDITOR_BEGIN, EDITOR_END, buildEditorBlock(json));
}

/**
 * Reads tokens.json and tokens.css under a root and returns both texts.
 *
 * @param {string} root - Repository root.
 * @returns {{json: object, css: string}} Parsed brand source and current css.
 */
export function readSources(root = ROOT) {
  return {
    json: JSON.parse(readFileSync(join(root, TOKENS_JSON), "utf8")),
    css: readFileSync(join(root, TOKENS_CSS), "utf8"),
  };
}

/**
 * Regenerates tokens.css, or only reports drift in check mode.
 *
 * @param {string} root - Repository root.
 * @param {boolean} check - When true, do not write.
 * @returns {boolean} True when tokens.css is (now) up to date.
 */
export function run(root = ROOT, check = false) {
  const { json, css } = readSources(root);
  const next = applyBlock(css, json);
  if (next === css) return true;
  if (!check) writeFileSync(join(root, TOKENS_CSS), next);
  return !check;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const check = process.argv.includes("--check");
  if (run(ROOT, check)) {
    console.log(check ? "tokens.css is up to date" : "tokens.css generated");
  } else {
    console.error("tokens.css is out of date: run `pnpm tokens` and commit the result");
    process.exit(1);
  }
}
