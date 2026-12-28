/** One round trip per import format, with files we make ourselves: `npx tsx spike/import/import-bench.ts`. */
import { buildPatternScene, generatePattern, renderPrintSheet } from "@tafsila/engine";
import { bbox, pathLength, samplePath } from "@tafsila/engine/geometry";
import { buildA0Pdf, buildA4Pdf } from "@tafsila/export";
import { seedDress, sizeM } from "@tafsila/test-fixtures";
import type { Path, Point } from "@tafsila/schemas";
import DxfParser from "dxf-parser";
import { Helper } from "dxf";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { fromPatternResult, toPatternResult } from "../../src/adapter";
import { applyCommand } from "../../src/commands";

const root = new URL("../../../../", import.meta.url).pathname;
const { chromium } = createRequire(`${root}apps/web/package.json`)("@playwright/test");
const kb = (b: Uint8Array | string): string => `${(gzipSync(b).length / 1024).toFixed(1)} kB`;
const toPath = (d: string): Path => {
  const out: Path = [];
  let at: Point = { x: 0, y: 0 };
  let start = at;
  for (const m of d.matchAll(/([MLHVCQZ])([^MLHVCQZ]*)/g)) {
    const v = (m[2]!.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
    // svgpath leaves out a repeated command letter, so one letter may carry several points.
    if (m[1] === "M") {
      start = at = { x: v[0]!, y: v[1]! };
      for (let i = 2; i < v.length; i += 2) {
        const to = { x: v[i]!, y: v[i + 1]! };
        out.push({ kind: "line", from: at, to });
        at = to;
      }
    } else if (m[1] === "L")
      for (let i = 0; i < v.length; i += 2) {
        const to = { x: v[i]!, y: v[i + 1]! };
        out.push({ kind: "line", from: at, to });
        at = to;
      }
    else if (m[1] === "Z") {
      if (Math.hypot(at.x - start.x, at.y - start.y) > 0.01) out.push({ kind: "line", from: at, to: start });
      at = start;
    } else if (m[1] === "C")
      for (let i = 0; i < v.length; i += 6) {
        const to = { x: v[i + 4]!, y: v[i + 5]! };
        out.push({
          kind: "cubic",
          from: at,
          c1: { x: v[i]!, y: v[i + 1]! },
          c2: { x: v[i + 2]!, y: v[i + 3]! },
          to,
        });
        at = to;
      }
    else {
      const to =
        m[1] === "H" ? { x: v[0]!, y: at.y } : m[1] === "V" ? { x: at.x, y: v[0]! } : { x: v[0]!, y: v[1]! };
      out.push({ kind: "line", from: at, to });
      at = to;
    }
  }
  return out;
};

// Export proof: seed dress -> document -> move a node -> PatternResult -> the unchanged PDF builder.
const original = generatePattern(seedDress, sizeM);
const doc = fromPatternResult(original, "نموذج");
const first = doc.pieces[0]!;
const node = first.nodes[2]!;
const edited = applyCommand(doc, {
  type: "move-node",
  payload: { pieceId: first.id, nodeId: node.id, to: { x: node.at.x + 12, y: node.at.y + 8 } },
});
const result = toPatternResult(edited);
const scene = buildPatternScene(result);
const fonts = {
  regular: new Uint8Array(readFileSync(`${root}apps/web/public/fonts/IBMPlexSansArabic-Regular.ttf`)),
  bold: new Uint8Array(readFileSync(`${root}apps/web/public/fonts/IBMPlexSansArabic-Bold.ttf`)),
};
const meta = {
  title: "نموذج",
  versionNo: 1,
  clientLabel: "",
  engineVersion: result.engineVersion,
  createdAt: "2026-12-28T10:00:00Z",
};
const a4 = await buildA4Pdf(result, scene, meta, { fonts });
const a0 = await buildA0Pdf(result, scene, meta, { fonts });
console.log(
  `export: report ${result.validation.status} (${result.validation.checks.length} checks; not passing: ${result.validation.checks
    .filter((c) => c.status !== "pass")
    .map((c) => `${c.id} ${c.status} ${c.message.en}`)
    .join("; ")}), A4 ${a4.pageCount} pages, A0 ${a0.pageCount} page(s)`,
);

// PDF: every closed path of a page, in mm.
async function pdfPaths(bytes: Uint8Array, pageNo: number): Promise<Path[]> {
  const pdf = await pdfjs.getDocument({
    data: bytes.slice(),
    isEvalSupported: false,
    disableFontFace: true,
  } as never).promise;
  const page = await pdf.getPage(pageNo);
  const list = await page.getOperatorList();
  const OPS = pdfjs.OPS;
  const mm = 25.4 / 72;
  const out: Path[] = [];
  let m = [1, 0, 0, 1, 0, 0];
  const stack: number[][] = [];
  list.fnArray.forEach((fn: number, i: number) => {
    const a = list.argsArray[i];
    if (fn === OPS.save) stack.push(m);
    else if (fn === OPS.restore) m = stack.pop() ?? m;
    else if (fn === OPS.transform) {
      const [b, c] = [m, a as number[]];
      m = [
        b[0]! * c[0]! + b[2]! * c[1]!,
        b[1]! * c[0]! + b[3]! * c[1]!,
        b[0]! * c[2]! + b[2]! * c[3]!,
        b[1]! * c[2]! + b[3]! * c[3]!,
        b[0]! * c[4]! + b[2]! * c[5]! + b[4]!,
        b[1]! * c[4]! + b[3]! * c[5]! + b[5]!,
      ];
    } else if (fn === OPS.constructPath) {
      const v = a[1][0] as ArrayLike<number>;
      if (!v) return;
      const pt = (x: number, y: number): Point => ({
        x: (m[0]! * x + m[2]! * y + m[4]!) * mm,
        y: (m[1]! * x + m[3]! * y + m[5]!) * mm,
      });
      let path: Path = [];
      let at = pt(0, 0);
      let start = at;
      const flush = (): void => {
        if (path.length) out.push(path);
        path = [];
      };
      for (let k = 0; k < v.length;) {
        const op = v[k]!;
        if (op === 0) {
          flush();
          start = at = pt(v[k + 1]!, v[k + 2]!);
          k += 3;
        } else if (op === 1) {
          const to = pt(v[k + 1]!, v[k + 2]!);
          path.push({ kind: "line", from: at, to });
          at = to;
          k += 3;
        } else if (op === 2) {
          const to = pt(v[k + 5]!, v[k + 6]!);
          path.push({
            kind: "cubic",
            from: at,
            c1: pt(v[k + 1]!, v[k + 2]!),
            c2: pt(v[k + 3]!, v[k + 4]!),
            to,
          });
          at = to;
          k += 7;
        } else if (op === 3) k += 5;
        else {
          if (Math.hypot(at.x - start.x, at.y - start.y) > 0.01)
            path.push({ kind: "line", from: at, to: start });
          at = start;
          k += 1;
        }
      }
      flush();
    }
  });
  return out;
}
const sizes = (p: Path): [number, number] => {
  const b = bbox(samplePath(p));
  return [b.maxX - b.minX, b.maxY - b.minY];
};
for (const [name, pdf] of [
  ["A4", a4],
  ["A0", a0],
] as const) {
  let square = "";
  let count = 0;
  let curves = 0;
  const found: Path[] = [];
  for (let n = 1; n <= pdf.pageCount; n += 1)
    for (const p of await pdfPaths(pdf.bytes, n)) {
      count += 1;
      curves += p.filter((s) => s.kind === "cubic").length;
      found.push(p);
      const [w, h] = sizes(p);
      if (Math.abs(w - 100) < 2 && Math.abs(h - 100) < 2)
        square ||= `page ${n}: ${w.toFixed(3)} x ${h.toFixed(3)} mm`;
    }
  console.log(
    `PDF import (${name}): ${count} paths, ${curves} curves; 100 mm square ${square || "not found"}`,
  );
  if (name === "A0") {
    const want = result.pieces.map((p) => pathLength(p.cutPath));
    const lengths = found.map((p) => pathLength(p));
    console.log(
      `  cut lines found whole: ${want.filter((w) => lengths.some((l) => Math.abs(l - w) < 0.1)).length} of ${want.length}`,
    );
  }
}

// SVG
const svg = renderPrintSheet(result);
const page = await (await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" })).newPage();
const code = (
  await build({
    entryPoints: [new URL("svg-page.ts", import.meta.url).pathname],
    bundle: true,
    write: false,
    format: "iife",
    minify: true,
  })
).outputFiles[0]!;
await page.setContent("<!doctype html>");
await page.addScriptTag({ content: code.text });
const read = await page.evaluate((t: string) => (window as any).readSvg(t), svg);
await page.context().browser()!.close();
const lens = (read.paths as { d: string }[]).map((p) => {
  try {
    return pathLength(toPath(p.d));
  } catch {
    return 0;
  }
});
const off = result.pieces.map((p) => Math.min(...lens.map((l) => Math.abs(l - pathLength(p.cutPath)))));
console.log(
  `SVG import: ${read.paths.length} paths, scale ${read.k} mm per unit, reader ${kb(code.contents)} gzip; largest cut-line length difference ${Math.max(...off).toFixed(3)} mm over ${off.length} pieces`,
);

// DXF: units mm in one file and inches in the other; a line, a bulged polyline (half circle r 50), a spline and a block.
const dxf = (units: number): string => {
  const k = units === 1 ? 1 / 25.4 : 1;
  const n = (v: number): string => (v * k).toFixed(6);
  return [
    "0",
    "SECTION",
    "2",
    "HEADER",
    "9",
    "$INSUNITS",
    "70",
    String(units),
    "0",
    "ENDSEC",
    "0",
    "SECTION",
    "2",
    "BLOCKS",
    "0",
    "BLOCK",
    "8",
    "1",
    "2",
    "FRONT",
    "70",
    "0",
    "10",
    "0",
    "20",
    "0",
    "30",
    "0",
    "3",
    "FRONT",
    "0",
    "LWPOLYLINE",
    "8",
    "1",
    "90",
    "3",
    "70",
    "1",
    "10",
    n(0),
    "20",
    n(0),
    "10",
    n(100),
    "20",
    n(0),
    "42",
    "1",
    "10",
    n(100),
    "20",
    n(100),
    "0",
    "ENDBLK",
    "8",
    "1",
    "0",
    "ENDSEC",
    "0",
    "SECTION",
    "2",
    "ENTITIES",
    "0",
    "LINE",
    "8",
    "7",
    "10",
    n(0),
    "20",
    n(0),
    "11",
    n(0),
    "21",
    n(200),
    "0",
    "SPLINE",
    "8",
    "14",
    "70",
    "8",
    "71",
    "3",
    "72",
    "8",
    "73",
    "4",
    "74",
    "0",
    ...[0, 0, 0, 0, 1, 1, 1, 1].flatMap((q) => ["40", String(q)]),
    ...[
      [0, 0],
      [30, 60],
      [70, 60],
      [100, 0],
    ].flatMap(([x, y]) => ["10", n(x!), "20", n(y!), "30", "0"]),
    "0",
    "INSERT",
    "8",
    "1",
    "2",
    "FRONT",
    "10",
    n(300),
    "20",
    n(0),
    "0",
    "ENDSEC",
    "0",
    "EOF",
    "",
  ].join("\n");
};
for (const units of [4, 1]) {
  const file = dxf(units);
  const p = new DxfParser().parseSync(file)! as any;
  const block = p.blocks.FRONT?.entities[0];
  console.log(
    `dxf-parser, $INSUNITS ${units}:`,
    "units",
    p.header.$INSUNITS,
    "| types",
    p.entities.map((e: any) => e.type).join(","),
    "| line length",
    Math.hypot(
      p.entities[0].vertices[1].x - p.entities[0].vertices[0].x,
      p.entities[0].vertices[1].y - p.entities[0].vertices[0].y,
    ),
    "| spline points",
    p.entities[1]?.controlPoints?.length,
    "knots",
    p.entities[1]?.knotValues?.length,
    "| block",
    block?.type,
    "bulge",
    block?.vertices?.map((v: any) => v.bulge ?? 0).join("/"),
    "closed",
    block?.shape,
  );
  const h = new Helper(file) as any;
  const flat = h.denormalised;
  console.log(
    `dxf, $INSUNITS ${units}:`,
    "units",
    h.parsed.header.insUnits,
    "| types",
    flat.map((e: any) => e.type).join(","),
    "| spline points",
    flat.find((e: any) => e.type === "SPLINE")?.controlPoints?.length,
    "| block vertices",
    JSON.stringify(flat.find((e: any) => e.type === "LWPOLYLINE")?.vertices),
    "transforms",
    JSON.stringify(flat.find((e: any) => e.type === "LWPOLYLINE")?.transforms),
  );
}
const size = async (code: string): Promise<string> =>
  kb(
    (
      await build({
        stdin: { contents: code, resolveDir: new URL("../../", import.meta.url).pathname },
        bundle: true,
        minify: true,
        write: false,
        format: "esm",
        platform: "browser",
        logLevel: "error",
      })
    ).outputFiles[0]!.contents,
  );
console.log(
  "gzip: dxf-parser",
  await size('import P from "dxf-parser";window.x=P'),
  "| dxf",
  await size('import {Helper} from "dxf";window.x=Helper'),
  "| svgpath",
  await size('import s from "svgpath";window.x=s'),
  "| @tarikjabiri/dxf",
  await size('import * as s from "@tarikjabiri/dxf";window.x=s').catch(() => "failed"),
  "| pdfjs main",
  kb(readFileSync("node_modules/pdfjs-dist/build/pdf.min.mjs")),
  "worker",
  kb(readFileSync("node_modules/pdfjs-dist/build/pdf.worker.min.mjs")),
  "| clipper2-ts",
  await size('import {inflatePathsD,unionD} from "clipper2-ts";window.x=[inflatePathsD,unionD]'),
  "| paper core",
  kb(readFileSync("node_modules/paper/dist/paper-core.min.js")),
  "| zundo",
  await size('import {temporal} from "zundo";window.x=temporal'),
  "| immer",
  await size(
    'import {produceWithPatches,enablePatches} from "immer";enablePatches();window.x=produceWithPatches',
  ),
  "| our page part",
  await size(
    'import * as a from "./src/commands.ts";import * as b from "./src/homography.ts";import * as c from "./src/outline.ts";window.x=[a,b,c]',
  ),
  "| our document package with zod",
  await size('import * as s from "./src/index.ts";window.x=s'),
  "| our adapter + engine parts",
  await size('import * as s from "./src/adapter.ts";window.x=s'),
);
