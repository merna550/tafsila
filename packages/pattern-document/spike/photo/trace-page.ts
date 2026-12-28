/** Browser side of the trace bench: draws synthetic photos of a real piece and traces them with both candidates. */
import { homographyFrom, project, type Matrix3 } from "../../src/homography";
import { simplify, traceOutline } from "../../src/trace";
type Pt = { x: number; y: number };
declare const cv: any;
const W = 4000,
  H = 3000;
let seed = 3;
const rnd = (): number => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
function photo(kind: string, cam: Matrix3, piece: Pt[], a4: Pt[]): ImageData {
  const c = new OffscreenCanvas(W, H);
  const g = c.getContext("2d")!;
  const colours: Record<string, string[]> = {
    "kraft on dark table": ["#6b4a33", "#dcc590"],
    "white paper on light table": ["#b9ab95", "#f4f1ea"],
    "kraft with a strong shadow": ["#6b4a33", "#dcc590"],
    "patterned cloth": ["#8a6f55", "#e6d3a4"],
  };
  const [table, paper] = colours[kind]!;
  g.fillStyle = table!;
  g.fillRect(0, 0, W, H);
  if (kind === "patterned cloth") {
    g.fillStyle = "#d9c7a0";
    for (let y = 0; y < H; y += 160) g.fillRect(0, y, W, 36);
  }
  const poly = (pts: Pt[], fill: string): void => {
    g.fillStyle = fill;
    g.beginPath();
    pts.forEach((p, i) => {
      const q = project(cam, p);
      if (i) g.lineTo(q.x + 0.5, q.y + 0.5);
      else g.moveTo(q.x + 0.5, q.y + 0.5);
    });
    g.closePath();
    g.fill();
  };
  poly(a4, "#fbfaf7");
  poly(piece, paper!);
  if (kind === "kraft with a strong shadow") {
    const s = g.createLinearGradient(0, 0, W, H);
    s.addColorStop(0, "rgba(0,0,0,0)");
    s.addColorStop(0.45, "rgba(0,0,0,0.1)");
    s.addColorStop(1, "rgba(0,0,0,0.6)");
    g.fillStyle = s;
    g.fillRect(0, 0, W, H);
  }
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() + rnd() + rnd() - 1.5) * 22;
    d[i]! += n;
    d[i + 1]! += n;
    d[i + 2]! += n;
  }
  return img;
}
function toLine(p: Pt, line: Pt[]): number {
  let b = Infinity;
  for (let i = 0; i < line.length; i += 1) {
    const a = line[i]!,
      c = line[(i + 1) % line.length]!;
    const l = (c.x - a.x) ** 2 + (c.y - a.y) ** 2;
    const t =
      l === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * (c.x - a.x) + (p.y - a.y) * (c.y - a.y)) / l));
    b = Math.min(b, Math.hypot(p.x - a.x - (c.x - a.x) * t, p.y - a.y - (c.y - a.y) * t));
  }
  return b;
}
const dense = (l: Pt[]): Pt[] =>
  l.flatMap((a, i) => {
    const b = l[(i + 1) % l.length]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
    return Array.from({ length: n }, (_, k) => ({
      x: a.x + ((b.x - a.x) * k) / n,
      y: a.y + ((b.y - a.y) * k) / n,
    }));
  });
/** Largest distance between the two outlines, both ways, mm. */
const error = (mine: Pt[], truth: Pt[]): number =>
  mine.length < 3
    ? Infinity
    : Math.max(...dense(mine).map((p) => toLine(p, truth)), ...dense(truth).map((p) => toLine(p, mine)));
function withOpenCv(img: ImageData, click: Pt): Pt[] {
  const src = cv.matFromImageData(img),
    grey = new cv.Mat(),
    bw = new cv.Mat(),
    list = new cv.MatVector(),
    tree = new cv.Mat();
  cv.cvtColor(src, grey, cv.COLOR_RGBA2GRAY);
  cv.GaussianBlur(grey, grey, new cv.Size(3, 3), 0);
  cv.threshold(grey, bw, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
  cv.findContours(bw, list, tree, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_NONE);
  let out: Pt[] = [];
  for (let i = 0; i < list.size(); i += 1) {
    const c = list.get(i);
    if (c.rows > 100 && cv.pointPolygonTest(c, new cv.Point(click.x, click.y), false) > 0) {
      const d = c.data32S;
      out = Array.from({ length: c.rows }, (_, k) => ({ x: d[2 * k], y: d[2 * k + 1] }));
    }
    c.delete();
  }
  for (const m of [src, grey, bw, list, tree]) m.delete();
  return out.length ? simplify(out, 1) : out;
}
(window as any).trace = (piece: Pt[], cam: Matrix3) => {
  const a4 = [
    { x: 0, y: 200 },
    { x: 210, y: 200 },
    { x: 210, y: 497 },
    { x: 0, y: 497 },
  ];
  const h = homographyFrom(
    [
      { x: 100, y: -20 },
      { x: 900, y: -20 },
      { x: 900, y: 690 },
      { x: 100, y: 690 },
    ].map((mm) => ({ mm, px: project(cam, mm) })),
  )!;
  const mid = {
    x: piece.reduce((s, p) => s + p.x, 0) / piece.length,
    y: piece.reduce((s, p) => s + p.y, 0) / piece.length,
  };
  const click = project(cam, mid);
  return [
    "kraft on dark table",
    "white paper on light table",
    "kraft with a strong shadow",
    "patterned cloth",
  ].map((kind) => {
    const img = photo(kind, cam, piece, a4);
    const row: any = { kind };
    for (const [name, run] of [
      ["own", (): Pt[] => traceOutline(img, click)],
      ["opencv", (): Pt[] => withOpenCv(img, click)],
    ] as const) {
      const t = performance.now();
      const px = run();
      const ms = performance.now() - t;
      row[name] = {
        ms: Math.round(ms),
        points: px.length,
        errorMm: +error(
          px.map((p) => project(h, p)),
          piece,
        ).toFixed(2),
      };
    }
    return row;
  });
};
