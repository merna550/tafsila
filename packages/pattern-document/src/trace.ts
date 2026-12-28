/**
 * Outline of a paper piece in a photo: Otsu threshold, the filled area under the click, border following and
 * simplification (spike #541). No library; made for a worker, on plain pixel arrays.
 */
import type { Point } from "@tafsila/schemas";

/** RGBA pixels, as `ImageData` holds them. */
export interface Pixels {
  readonly data: Uint8ClampedArray | Uint8Array;
  readonly width: number;
  readonly height: number;
}

/** Grey levels. */
const LEVELS = 256;

/**
 * Brightness of every pixel, with a 3x3 mean to calm sensor noise.
 *
 * @param img - The photo.
 * @returns One byte per pixel.
 */
export function toGrey(img: Pixels): Uint8Array {
  const { data, width: w, height: h } = img;
  const raw = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < raw.length; i += 1, j += 4)
    raw[i] = (data[j]! * 77 + data[j + 1]! * 150 + data[j + 2]! * 29) >> 8;
  const out = raw.slice();
  for (let y = 1; y < h - 1; y += 1)
    for (let x = 1, i = y * w + 1; x < w - 1; x += 1, i += 1)
      out[i] =
        (raw[i - w - 1]! +
          raw[i - w]! +
          raw[i - w + 1]! +
          raw[i - 1]! +
          raw[i]! +
          raw[i + 1]! +
          raw[i + w - 1]! +
          raw[i + w]! +
          raw[i + w + 1]!) /
        9;
  return out;
}

/**
 * The grey level that best separates two groups of pixels (Otsu 1979).
 *
 * @param grey - Brightness per pixel.
 * @returns The threshold.
 */
export function otsu(grey: Uint8Array): number {
  const hist = new Float64Array(LEVELS);
  for (const v of grey) hist[v]! += 1;
  let total = 0;
  hist.forEach((n, v) => (total += n * v));
  let best = 0;
  let level = 0;
  let count = 0;
  let sum = 0;
  for (let v = 0; v < LEVELS; v += 1) {
    count += hist[v]!;
    sum += hist[v]! * v;
    const rest = grey.length - count;
    if (count === 0 || rest === 0) continue;
    const gap = sum / count - (total - sum) / rest;
    const score = count * rest * gap * gap;
    if (score > best) [best, level] = [score, v];
  }
  return level;
}

/**
 * Marks the connected area on the click's side of the threshold (scanline fill).
 *
 * @param grey - Brightness per pixel.
 * @param w - Image width.
 * @param at - The clicked pixel.
 * @param level - The threshold.
 * @returns 1 inside the area, 0 outside.
 */
function areaAt(grey: Uint8Array, w: number, at: Point, level: number): Uint8Array {
  const h = grey.length / w;
  const mask = new Uint8Array(grey.length);
  const light = grey[at.y * w + at.x]! > level;
  const same = (i: number): boolean => mask[i] === 0 && grey[i]! > level === light;
  const stack = [at.y * w + at.x];
  while (stack.length > 0) {
    const i = stack.pop()!;
    if (!same(i)) continue;
    const row = i - (i % w);
    let a = i;
    while (a > row && same(a - 1)) a -= 1;
    let b = i;
    while (b < row + w - 1 && same(b + 1)) b += 1;
    mask.fill(1, a, b + 1);
    for (const next of [-w, w]) {
      if (a + next < 0 || a + next >= w * h) continue;
      let open = false;
      for (let k = a + next; k <= b + next; k += 1) {
        const s = same(k);
        if (s && !open) stack.push(k);
        open = s;
      }
    }
  }
  return mask;
}

/** The 8 neighbours of a pixel, clockwise from the east. */
const AROUND = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
] as const;

/**
 * Follows the outer border of the marked area (Moore neighbours).
 *
 * @param mask - 1 inside the area.
 * @param w - Image width.
 * @returns Border pixels in order.
 */
function border(mask: Uint8Array, w: number): Point[] {
  const h = mask.length / w;
  const first = mask.indexOf(1);
  if (first < 0) return [];
  const start = { x: first % w, y: Math.floor(first / w) };
  const on = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
  const out: Point[] = [start];
  let { x, y } = start;
  let from = 4;
  for (let guard = mask.length; guard > 0; guard -= 1) {
    let found = -1;
    for (let k = 1; k <= 8; k += 1) {
      const dir = (from + k) % 8;
      if (on(x + AROUND[dir]![0], y + AROUND[dir]![1])) {
        found = dir;
        break;
      }
    }
    if (found < 0) return out;
    x += AROUND[found]![0];
    y += AROUND[found]![1];
    if (x === start.x && y === start.y) return out;
    out.push({ x, y });
    from = (found + 4) % 8;
  }
  return out;
}

/**
 * Fewest points that stay within a tolerance of the line (Douglas-Peucker).
 *
 * @param line - Points in order.
 * @param tolerance - Largest distance allowed.
 * @returns The kept points.
 */
export function simplify(line: readonly Point[], tolerance: number): Point[] {
  const keep = new Uint8Array(line.length);
  keep[0] = 1;
  keep[line.length - 1] = 1;
  const stack: [number, number][] = [[0, line.length - 1]];
  while (stack.length > 0) {
    const [a, b] = stack.pop()!;
    const [p, q] = [line[a]!, line[b]!];
    const size = Math.hypot(q.x - p.x, q.y - p.y);
    let worst = tolerance;
    let at = -1;
    for (let i = a + 1; i < b; i += 1) {
      const r = line[i]!;
      const off =
        size === 0
          ? Math.hypot(r.x - p.x, r.y - p.y)
          : Math.abs((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)) / size;
      if (off > worst) [worst, at] = [off, i];
    }
    if (at < 0) continue;
    keep[at] = 1;
    stack.push([a, at], [at, b]);
  }
  return line.filter((_, i) => keep[i] === 1);
}

/**
 * Outline of the paper under a click.
 *
 * @param img - The photo.
 * @param click - A pixel on the paper.
 * @param tolerancePx - Simplification tolerance.
 * @returns Outline points in pixels.
 */
export function traceOutline(img: Pixels, click: Point, tolerancePx = 1): Point[] {
  const grey = toGrey(img);
  const at = { x: Math.round(click.x), y: Math.round(click.y) };
  return simplify(border(areaAt(grey, img.width, at, otsu(grey)), img.width), tolerancePx);
}
