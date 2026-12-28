/** Trace bench: `npx tsx spike/photo/trace-bench.ts`. */
import { generatePattern } from "@tafsila/engine";
import { bbox, samplePath } from "@tafsila/engine/geometry";
import { dartedBlouse, sizeM } from "@tafsila/test-fixtures";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";
import { camera } from "./camera";
const root = new URL("../../../../", import.meta.url).pathname;
const { chromium } = createRequire(`${root}apps/web/package.json`)("@playwright/test");
const cvFile = createRequire(import.meta.url).resolve("@techstark/opencv-js");
const cvText = readFileSync(cvFile);
const own = (
  await build({
    entryPoints: [new URL("../../src/trace.ts", import.meta.url).pathname],
    bundle: true,
    minify: true,
    write: false,
    format: "esm",
  })
).outputFiles[0]!.contents;
console.log(
  `opencv.js ${(cvText.length / 1e6).toFixed(1)} MB, gzip ${(gzipSync(cvText).length / 1e6).toFixed(2)} MB; own trace gzip ${(gzipSync(own).length / 1024).toFixed(1)} kB`,
);
const page = await (await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" })).newPage();
page.on("pageerror", (e: Error) => console.log("ERR", e.message));
page.on("console", (m: { text(): string }) => console.log("page:", m.text()));
const code = (
  await build({
    entryPoints: [new URL("trace-page.ts", import.meta.url).pathname],
    bundle: true,
    write: false,
    format: "iife",
  })
).outputFiles[0]!.text;
await page.setContent("<!doctype html><title>x</title>");
const load = Date.now();
await page.addScriptTag({ path: cvFile });
await page.evaluate(async () => {
  const w = window as any;
  if (w.cv instanceof Promise) w.cv = await w.cv;
  for (let i = 0; i < 600 && !w.cv?.Mat; i += 1) await new Promise((r) => setTimeout(r, 50));
});
console.log(`opencv.js ready in ${Date.now() - load} ms (local file, no download)`);
await page.addScriptTag({ content: code });
const piece = generatePattern(dartedBlouse, sizeM).pieces[0]!;
const pts = samplePath(piece.cutPath, 32).slice(0, -1);
const box = bbox(pts);
const placed = pts.map((p) => ({ x: p.x - box.minX + 330, y: p.y - box.minY + 20 }));
console.log("piece", piece.id, (box.maxX - box.minX).toFixed(0), "x", (box.maxY - box.minY).toFixed(0), "mm");
for (const tilt of [5, 20])
  console.log(
    "tilt",
    tilt,
    JSON.stringify(
      await page.evaluate(([p, c]: any) => (window as any).trace(p, c), [
        placed,
        camera(tilt, { x: 480, y: 330 }, 800),
      ] as any),
      null,
      0,
    ).replaceAll('},{"kind', '},\n{"kind'),
  );
await page.context().browser()!.close();
