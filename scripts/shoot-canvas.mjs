#!/usr/bin/env node
/* global window, document */
/**
 * Render each `*.dc.html` design-canvas board to desktop and mobile PNGs.
 *
 * The board files are written for the canvas tool, so a plain screenshot shows nothing:
 * they use `<x-dc>`/`<helmet>` wrappers, `{{...}}` lookups, `<sc-for>` repeats and
 * `<dc-import>` includes, all resolved at runtime. This script reimplements just enough
 * of that to draw one board standalone in Chromium.
 *
 * Usage: node shoot-canvas.mjs <boards-dir> <out-dir> [--only Name,Name]
 */
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { readdir, mkdir, readFile } from "node:fs/promises";
import { resolve, basename } from "node:path";
import { pathToFileURL } from "node:url";
import { DC_RUNTIME } from "./lib/dc-runtime.mjs";

const [dirArg, outArg, ...rest] = process.argv.slice(2);
if (!dirArg || !outArg) {
  console.error("usage: node shoot-canvas.mjs <boards-dir> <out-dir> [--only A,B]");
  process.exit(1);
}
const BOARDS = resolve(dirArg);
const OUT = resolve(outArg);
const onlyFlag = rest.indexOf("--only");
const only = onlyFlag >= 0 ? new Set(rest[onlyFlag + 1].split(",")) : null;

const SIZES = [
  { name: "desktop", width: 1280 },
  { name: "mobile", width: 390 },
];

/**
 * Build local `@font-face` rules for the two families the boards ask Google Fonts for.
 *
 * Google Fonts is usually unreachable from a sandbox, so without this the boards fall back
 * to a system face and the picture misrepresents the design.
 *
 * @param {string} fontsRoot Directory holding a `node_modules` with the `@fontsource`
 *   packages installed. Missing files are skipped, so an absent directory yields "".
 * @returns {Promise<string>} CSS text, or "" when no font file was found.
 */
async function localFontCss(fontsRoot) {
  const { stat } = await import("node:fs/promises");
  const packs = [
    ["Alexandria", "@fontsource/alexandria", "alexandria", [500, 600, 700]],
    [
      "IBM Plex Sans Arabic",
      "@fontsource/ibm-plex-sans-arabic",
      "ibm-plex-sans-arabic",
      [400, 500, 600, 700],
    ],
  ];
  const SUBSETS = ["arabic", "latin"];

  // one flat list of candidate files, so the lookup below stays a single loop
  const wanted = packs.flatMap(([family, pkg, slug, weights]) =>
    weights.flatMap((weight) =>
      SUBSETS.map((subset) => ({
        family,
        weight,
        file: resolve(fontsRoot, "node_modules", pkg, "files", `${slug}-${subset}-${weight}-normal.woff2`),
      })),
    ),
  );

  const present = async (file) => {
    try {
      await stat(file);
      return true;
    } catch {
      return false; // that weight or subset is simply not installed
    }
  };

  const faces = [];
  for (const { family, weight, file } of wanted) {
    if (!(await present(file))) continue;
    faces.push(
      `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};` +
        `font-display:block;src:url("${pathToFileURL(file).href}") format("woff2")}`,
    );
  }
  return faces.join("\n");
}
const FONT_CSS = await localFontCss(resolve(process.env.CANVAS_FONTS || resolve(BOARDS, "..", "fonts")));

/**
 * Pull the parts of a board file the renderer needs out of its raw text.
 *
 * @param {string} html Contents of one `*.dc.html` board.
 * @returns {{body: string, script: string, propsSpec: object, helmet: string}} The markup
 *   inside `<x-dc>` with `<helmet>` removed, the `renderVals` source, the parsed
 *   `data-props` spec, and the `<helmet>` contents.
 */
function parseBoard(html) {
  const bodyMatch = html.match(/<x-dc>([\s\S]*?)<\/x-dc>/i);
  let body = bodyMatch ? bodyMatch[1] : html;
  body = body.replace(/<helmet>[\s\S]*?<\/helmet>/gi, "");
  const scriptMatch = html.match(/<script[^>]*data-dc-script[^>]*>([\s\S]*?)<\/script>/i);
  const script = scriptMatch ? scriptMatch[1] : "";
  const propsMatch = html.match(/data-props='([^']*)'/);
  let propsSpec;
  try {
    propsSpec = propsMatch ? JSON.parse(propsMatch[1]) : {};
  } catch {
    propsSpec = {}; // a board with malformed data-props still renders
  }
  const helmetMatch = html.match(/<helmet>([\s\S]*?)<\/helmet>/i);
  return { body, script, propsSpec, helmet: helmetMatch ? helmetMatch[1] : "" };
}

const files = (await readdir(BOARDS))
  .filter((f) => f.endsWith(".dc.html"))
  .filter((f) => !only || only.has(basename(f, ".dc.html")));
files.sort();

// every board is a potential dc-import target
const sources = {};
for (const f of await readdir(BOARDS)) {
  if (!f.endsWith(".dc.html")) continue;
  sources[basename(f, ".dc.html")] = parseBoard(await readFile(resolve(BOARDS, f), "utf8"));
}

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const results = [];

// Boards without `expand: "fill"` are fixed-width (overlays, print sheets, the identity
// boards). They do not reflow, so a "mobile" shot would be a byte-identical duplicate —
// render those once.
let fluid = null;
try {
  const canvas = JSON.parse(await readFile(resolve(BOARDS, "canvas.json"), "utf8"));
  fluid = new Set(
    Object.entries(canvas.boards || {})
      .filter(([, b]) => b.expand === "fill")
      .map(([k]) => basename(k, ".dc.html")),
  );
} catch {
  /* no canvas.json: render every size */
}

/**
 * Swap the board's Google Fonts link for locally installed faces.
 *
 * @param {import("playwright").Page} page Page already holding the expanded board.
 * @param {string} css `@font-face` rules from {@link localFontCss}; "" does nothing.
 * @returns {Promise<void>}
 */
async function useLocalFonts(page, css) {
  if (!css) return;
  await page.evaluate((text) => {
    // drop the remote stylesheet the board asks for; it cannot load here
    document.querySelectorAll('link[href*="fonts.googleapis.com"]').forEach((l) => l.remove());
    const style = document.createElement("style");
    style.textContent = text;
    document.head.prepend(style);
  }, css);
}

/**
 * Draw one board at one width and write the PNG.
 *
 * @param {string} file Board filename, relative to the boards directory.
 * @param {{name: string, width: number}} size Which width to draw at.
 * @returns {Promise<object>} A result row: the height drawn, or `failed` with the reason.
 */
async function shoot(file, size) {
  const name = basename(file, ".dc.html");
  const page = await browser.newPage({
    viewport: { width: size.width, height: 900 },
    // 1x keeps the files to the widths docs/design/screens/README.md documents
    // (desktop 1280 px, mobile 390 px) and the repo light; fullPage so nothing is cut.
    deviceScaleFactor: 1,
  });
  const errors = [];
  // the boards load the canvas tool's own script; it is not needed and not in the repo
  await page.route("**/support.js", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  try {
    await page.goto(pathToFileURL(resolve(BOARDS, file)).href, { waitUntil: "domcontentloaded" });
    await page.evaluate(
      ([s]) => {
        window.__dcSelf = s;
      },
      [sources[name]],
    );
    await page.evaluate(`(${DC_RUNTIME})(${JSON.stringify(sources)})`);
    await useLocalFonts(page, FONT_CSS);
    await page.waitForTimeout(500);
    try {
      await page.evaluate(() => document.fonts.ready);
    } catch {
      // document.fonts is optional; a missing one only means no webfont to wait for
    }
    await page.waitForTimeout(200);
    await page.screenshot({ path: resolve(OUT, `${name}.${size.name}.png`), fullPage: true });
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    return { name, size: size.name, height, errors: errors.slice(0, 2) };
  } catch (e) {
    return { name, size: size.name, failed: e.message };
  } finally {
    await page.close();
  }
}

for (const file of files) {
  const name = basename(file, ".dc.html");
  const sizes = fluid && !fluid.has(name) ? SIZES.filter((s) => s.name === "desktop") : SIZES;
  for (const size of sizes) {
    results.push(await shoot(file, size));
  }
}
await browser.close();

const bad = results.filter((row) => row.failed);
const noisy = results.filter((row) => !row.failed && row.errors && row.errors.length > 0);
for (const row of bad) console.log(`FAIL ${row.name}.${row.size}: ${row.failed}`);
for (const row of noisy) {
  console.log(`warn ${row.name}.${row.size} h=${row.height}: ${row.errors.join(" | ").slice(0, 110)}`);
}
console.log(`\n${results.length - bad.length}/${results.length} rendered into ${OUT}`);
