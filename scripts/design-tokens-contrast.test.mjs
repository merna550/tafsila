// Tests that every colour pair the design system allows is readable: WCAG contrast (issue #80).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { DERIVED, resolve } from "./gen-tokens.mjs";

const json = JSON.parse(
  readFileSync(join(new URL("..", import.meta.url).pathname, "docs/design-system/tokens.json"), "utf8"),
);
const NEUTRALS = ["surface", "surface-raised", "surface-sunken"];

/** The theme the helpers below read from; set per describe block. */
let theme = { tokens: json.color.tokens, derived: DERIVED, textBan: [] };

/**
 * Looks up a colour by token name (or a derived one) as r, g, b.
 *
 * @param {string} name - Token name.
 * @returns {number[]} RGB channels 0-255.
 */
function rgb(name) {
  const hex = (theme.derived[name] ?? resolve(theme.tokens, name)).replace("#", "");
  return [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
}

/**
 * Computes the WCAG relative luminance of a token.
 *
 * @param {string} name - Token name.
 * @returns {number} Luminance 0-1.
 */
function luminance(name) {
  const [r, g, b] = rgb(name).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Computes the WCAG contrast ratio between two tokens.
 *
 * @param {string} a - First token name.
 * @param {string} b - Second token name.
 * @returns {number} Ratio from 1 to 21.
 */
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Pairs [foreground, background] that carry text and must reach 4.5:1. */
const TEXT_PAIRS = [
  ...["ink", "ink-muted", "primary", "success", "warning", "danger", "accent"].flatMap((fg) =>
    NEUTRALS.map((bg) => [fg, bg]),
  ),
  ["on-primary", "primary"],
  ["on-primary", "danger"],
  ["on-primary", "success"],
  ["on-primary", "warning"],
  ["on-primary", "primary-hover"],
  ["on-accent", "accent"],
  ["ink", "saffron"],
  ["ink", "primary-soft"],
  ["ink", "accent-soft"],
  ["primary", "primary-soft"],
];

/** Pairs that are controls or focus indicators and must reach 3:1. */
const NON_TEXT_PAIRS = [
  ["border-strong", "surface-raised"],
  ["border-strong", "surface"],
  ["focus-ring", "surface"],
  ["focus-ring", "surface-raised"],
];

/** Order stage pills (ink on soft) and the late-payment pill: semantic, shared by every theme. */
const STATUS_PAIRS = [
  ...["waiting", "measuring", "sewing", "fitting", "ready", "delivered"].map((stage) => [
    `order-${stage}-ink`,
    `order-${stage}-soft`,
  ]),
  ["late-ink", "late-soft"],
  ...["success", "warning", "danger"].map((tone) => [tone, `${tone}-soft`]),
  ["ink-muted", "surface-sunken"],
];

/** The two themes of the pattern editor (issue #550). */
const EDITOR_THEMES = Object.entries(json.editor.themes).map(([name, { tokens, primaryHover }]) => [
  `pattern editor (${name})`,
  {
    tokens: [...tokens, ...json.color.tokens],
    derived: { "primary-hover": primaryHover },
    textBan: ["accent"],
  },
]);

/** What is drawn on the editor's sheet and must be seen, at least 3:1 on it. */
const DRAWN = [
  ...["cut", "stitch", "construction", "dart", "snap-point", "snap-middle", "snap-align"].map(
    (name) => `draw-${name}`,
  ),
  "primary",
];

const THEMES = [
  ["base theme", { tokens: json.color.tokens, derived: DERIVED, textBan: [] }],
  [
    "workshop theme (indigo)",
    // the workshop theme overrides brand roles and inherits the shared status tokens
    {
      tokens: [...json.workshop.color.tokens, ...json.color.tokens], // first match wins
      derived: { "primary-hover": json.workshop.primaryHover },
      // the indigo brand's chalk coral is a fill colour: it is 3.7:1 on white, so never text
      textBan: ["accent"],
    },
  ],
  ...EDITOR_THEMES,
];

describe.each(EDITOR_THEMES)("drawing colour contrast: %s", (_name, scope) => {
  beforeAll(() => {
    theme = scope;
  });

  it.each(DRAWN)("%s on the sheet is at least 3:1", (name) => {
    expect(ratio(name, "draw-canvas")).toBeGreaterThanOrEqual(3);
  });

  it("secondary button text on its fill is at least 4.5:1", () => {
    expect(ratio("primary-hover", "primary-soft")).toBeGreaterThanOrEqual(4.5);
  });
});

describe.each(THEMES)("design token contrast: %s", (_name, scope) => {
  beforeAll(() => {
    theme = scope;
  });

  it.each(TEXT_PAIRS)("text %s on %s is at least 4.5:1", (fg, bg) => {
    if (theme.textBan.includes(fg)) return; // not allowed as text in this theme
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(NON_TEXT_PAIRS)("%s on %s is at least 3:1", (fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(3);
  });

  it.each(STATUS_PAIRS)("status text %s on %s is at least 4.5:1", (fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});
