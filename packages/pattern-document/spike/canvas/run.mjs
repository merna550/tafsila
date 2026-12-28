/** Runs the canvas bench: node spike/canvas/run.mjs (needs the preinstalled Chromium). 4x CPU slowdown, 3 rounds, median. */
import { build } from "esbuild";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";
import { cpus } from "node:os";
const root = new URL("../../../../", import.meta.url).pathname;
const { chromium } = createRequire(`${root}apps/web/package.json`)("@playwright/test");
const here = new URL(".", import.meta.url).pathname;
const bundle = async (stdin, entry) =>
  (
    await build({
      ...(entry ? { entryPoints: [entry] } : { stdin: { contents: stdin, resolveDir: here } }),
      bundle: true,
      minify: true,
      write: false,
      format: "iife",
      jsx: "automatic",
      define: { "process.env.NODE_ENV": '"production"' },
      nodePaths: [`${root}apps/web/node_modules`],
      logLevel: "error",
    })
  ).outputFiles[0].text;
const kb = (t) => `${(gzipSync(t).length / 1024).toFixed(1)} kB`;
console.log(
  "gzip:",
  "konva core + Path + Rect",
  kb(
    await bundle(
      'import K from "konva/lib/Core";import {Path} from "konva/lib/shapes/Path";import {Rect} from "konva/lib/shapes/Rect";window.x=[K,Path,Rect]',
    ),
  ),
  "| konva full",
  kb(await bundle('import K from "konva";window.x=K')),
  "| pixi used parts",
  kb(
    await bundle(
      'import {Application,Container,Graphics,Sprite,Texture} from "pixi.js";window.x=[Application,Container,Graphics,Sprite,Texture]',
    ),
  ),
  "| fabric used parts",
  kb(await bundle('import {Canvas,Path,Rect} from "fabric";window.x=[Canvas,Path,Rect]')),
);
console.log("machine:", cpus()[0].model, "x", cpus().length);
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
console.log("chromium", browser.version());
const med = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
for (const [name, file] of [
  ["SVG + React", "svg.tsx"],
  ["Konva", "konva.ts"],
  ["PixiJS", "pixi.ts"],
].filter(([n]) => !process.env.ONLY || n === process.env.ONLY)) {
  const code = await bundle(null, here + file);
  for (const count of process.env.NODES?.split(",").map(Number) ?? [300, 1000, 2000]) {
    const rounds = [];
    for (let r = 0; r < 3; r += 1) {
      const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
      page.on("pageerror", (e) => console.log("ERR", e.message));
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await page.setContent(
        '<!doctype html><html dir="rtl"><body style="margin:0"><div id="root"></div></body></html>',
      );
      await page.addScriptTag({ content: code });
      rounds.push(await page.evaluate((n) => window.go(n), count));
      if (r === 0 && process.argv[2])
        await page.screenshot({ path: `${process.argv[2]}/${name.slice(0, 3)}-${count}.png` });
      await page.close();
    }
    const cell = (op) =>
      `${op} frame p95 ${med(rounds.map((x) => x[op].gap.p95)).toFixed(1)} busy p95 ${med(rounds.map((x) => x[op].busy.p95)).toFixed(1)}`;
    console.log(
      name.padEnd(12),
      String(count).padEnd(5),
      `first ${med(rounds.map((x) => x.first)).toFixed(0)} ms |`,
      cell("drag"),
      "|",
      cell("pan"),
      "|",
      cell("zoom"),
    );
  }
}
await browser.close();
