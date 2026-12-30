import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import {
  ENGINE_MARKERS,
  NESTING_MARKERS,
  PDF_MARKERS,
  problemsOf,
  SVG_MARKERS,
  scanEngineChunks,
} from "./check-engine-chunk.mjs";

/**
 * Writes a fake `.next` folder with the given chunks and one page manifest.
 *
 * @param {Record<string, string>} chunks Chunk file name to content.
 * @param {string} manifest Content of the page client manifest.
 * @returns {string} The folder.
 */
function fakeBuild(chunks, manifest) {
  const dir = mkdtempSync(join(tmpdir(), "engine-chunk-"));
  mkdirSync(join(dir, "static", "chunks"), { recursive: true });
  mkdirSync(join(dir, "server", "app", "page"), { recursive: true });
  // The tests about the other groups take the svg one for granted.
  const all = { "s.js": SVG, ...chunks };
  for (const [name, text] of Object.entries(all)) writeFileSync(join(dir, "static", "chunks", name), text);
  writeFileSync(join(dir, "server", "app", "page", "page_client-reference-manifest.js"), manifest);
  return dir;
}

const ENGINE = ENGINE_MARKERS[0];
const PDF = PDF_MARKERS[0];
const NESTING = NESTING_MARKERS[0];
const SVG = SVG_MARKERS[0];

it("code that only a worker chunk holds is fine, for both groups", () => {
  const dir = fakeBuild(
    { "a.js": ENGINE, "w.js": `${PDF} ${PDF_MARKERS[1]}`, "n.js": NESTING, "b.js": "page code" },
    '["b.js"]',
  );
  const scan = scanEngineChunks(dir);
  expect(scan.engine).toEqual({ chunks: ["a.js"], loadedByPage: [] });
  expect(scan.pdf).toEqual({ chunks: ["w.js"], loadedByPage: [] });
  expect(scan.nesting).toEqual({ chunks: ["n.js"], loadedByPage: [] });
  expect(problemsOf(scan)).toEqual([]);
});

it("an engine chunk that a page loads is reported", () => {
  const dir = fakeBuild({ "a.js": ENGINE_MARKERS[1], "w.js": PDF, "n.js": NESTING }, '["a.js"]');
  expect(scanEngineChunks(dir).engine.loadedByPage).toEqual(["a.js"]);
  expect(problemsOf(scanEngineChunks(dir))[0]).toContain("engine code is loaded by a page bundle");
});

it("a pdf marker in a page chunk fails", () => {
  const dir = fakeBuild({ "a.js": ENGINE, "p.js": PDF, "n.js": NESTING }, '["p.js"]');
  const problems = problemsOf(scanEngineChunks(dir));
  expect(problems).toHaveLength(1);
  expect(problems[0]).toContain("pdf code is loaded by a page bundle: p.js");
});

it("a group that no chunk holds fails, because the worker was not bundled", () => {
  const dir = fakeBuild({ "a.js": ENGINE, "n.js": NESTING }, '["x.js"]');
  expect(problemsOf(scanEngineChunks(dir))).toEqual([
    "no chunk holds the pdf code, so its worker was not bundled.",
  ]);
});

it("one chunk may hold both groups when no page loads it", () => {
  const dir = fakeBuild({ "shared.js": `${ENGINE} ${PDF} ${NESTING}` }, "[]");
  expect(problemsOf(scanEngineChunks(dir))).toEqual([]);
});

it("a nesting chunk that a page loads is reported", () => {
  const dir = fakeBuild({ "a.js": ENGINE, "w.js": PDF, "n.js": NESTING }, '["n.js"]');
  expect(scanEngineChunks(dir).nesting.loadedByPage).toEqual(["n.js"]);
  expect(problemsOf(scanEngineChunks(dir))).toEqual(["nesting code is loaded by a page bundle: n.js"]);
});

it("a nesting group that no chunk holds fails, because the nesting worker was not bundled", () => {
  const dir = fakeBuild({ "a.js": ENGINE, "w.js": PDF }, '["x.js"]');
  expect(problemsOf(scanEngineChunks(dir))).toEqual([
    "no chunk holds the nesting code, so its worker was not bundled.",
  ]);
});

it("an svg reader that a page loads, or that no chunk holds, is reported", () => {
  const others = { "a.js": ENGINE, "w.js": PDF, "n.js": NESTING };
  expect(problemsOf(scanEngineChunks(fakeBuild(others, '["s.js"]')))).toEqual([
    "svg code is loaded by a page bundle: s.js",
  ]);
  expect(problemsOf(scanEngineChunks(fakeBuild({ ...others, "s.js": "" }, "[]")))).toEqual([
    "no chunk holds the svg code, so its worker was not bundled.",
  ]);
});
