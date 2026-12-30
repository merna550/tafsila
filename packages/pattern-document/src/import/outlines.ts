/** Finds the pieces among the lines of a drawing. It knows no file format, so PDF and DXF can use it too (issue #551). */
import { pointInPolygon, signedArea, type BBox } from "@tafsila/engine/geometry";
import type { Path, Point } from "@tafsila/schemas";
import { ImportError } from "./errors";
import { closedPath, joinLines } from "./join-lines";
import { IMPORT_GEOMETRY_LIMITS } from "./limits";
import { boundsOf, flattened, pointsAlong } from "./lines";
import type { DrawnLine, PieceOutline } from "./types";

/** Ends closer than this share of the drawing touch. */
const TOUCH_SHARE = 1e-4;
/** A line smaller than this share of the largest one is a mark, not a piece. */
const MIN_AREA_SHARE = 0.02;
/** An inner line at least this large belongs to the same piece: its stitch line in its cut line. */
const PAIR_AREA_SHARE = 0.6;
/** How far the sides of the page and of its frame may differ. */
const FRAME_TOLERANCE = 0.01;
/** Straight parts of a line may differ from it by this share of its size: enough to compare areas. */
const SHAPE_TOLERANCE_SHARE = 1e-3;
/** The size the user confirms is measured this closely, mm: the whole document is scaled by it. */
const SIZE_TOLERANCE_MM = 0.002;
/** Points of a line that are looked at to know whether it lies inside another. */
const INSIDE_SAMPLES = 16;
/** Share of these points that must be inside: a stitch line may touch the cut line at a fold. */
const INSIDE_SHARE = 0.75;
/** Sides of a frame. */
const FRAME_SIDES = 4;

/** The size of the page, mm. */
export interface PageSize {
  /** Width. */
  readonly widthMm: number;
  /** Height. */
  readonly heightMm: number;
}

/** A closed line with its measures. */
interface Measured {
  /** The line. */
  readonly line: DrawnLine;
  /** The line as points. */
  readonly points: readonly Point[];
  /** Its box. */
  readonly box: BBox;
  /** Its area, mm². */
  readonly areaMm2: number;
  /** Whether it is a rectangle as large as the page. */
  readonly isFrame: boolean;
}

/** The pieces of a drawing and how many of its lines are none. */
export interface FoundPieces {
  /** The pieces, in the order they were drawn. */
  readonly pieces: PieceOutline[];
  /** Number of lines that belong to no piece. */
  readonly otherLines: number;
}

/**
 * The larger side of the box around some lines.
 *
 * @param paths - The lines.
 * @returns The size; 0 when they have none.
 */
function extentOf(paths: readonly Path[]): number {
  const box = boundsOf(
    paths.flat().flatMap((s) => (s.kind === "line" ? [s.from, s.to] : [s.from, s.c1, s.c2, s.to])),
  );
  return Math.max(0, box.maxX - box.minX, box.maxY - box.minY);
}

/**
 * Whether a line is a rectangle as large as the page.
 *
 * @param path - A closed line.
 * @param box - Its box.
 * @param areaMm2 - Its area.
 * @param page - The page.
 * @returns True for a frame.
 */
function isPageFrame(path: Path, box: BBox, areaMm2: number, page: PageSize | undefined): boolean {
  if (!page || path.length !== FRAME_SIDES || path.some((segment) => segment.kind !== "line")) return false;
  const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
  /**
   * Whether two measures are the same up to rounding.
   *
   * @param a - The first.
   * @param b - The second.
   * @returns True within the tolerance.
   */
  const isClose = (a: number, b: number): boolean => Math.abs(a - b) <= FRAME_TOLERANCE * b;
  return isClose(width, page.widthMm) && isClose(height, page.heightMm) && isClose(areaMm2, width * height);
}

/**
 * Measures closed lines.
 *
 * @param lines - The lines.
 * @param page - The page.
 * @returns Their measures.
 * @throws {ImportError} IMPORT_TOO_COMPLEX when all of them together need too many points.
 */
function measured(lines: readonly DrawnLine[], page: PageSize | undefined): Measured[] {
  let left: number = IMPORT_GEOMETRY_LIMITS.measuredPoints;
  return lines.map((line) => {
    const tolerance = Math.max(extentOf([line.path]) * SHAPE_TOLERANCE_SHARE, Number.MIN_VALUE);
    const points = flattened(line.path, tolerance, left);
    left -= points.length;
    const box = boundsOf(points);
    const areaMm2 = Math.abs(signedArea(points));
    return { line, points, box, areaMm2, isFrame: isPageFrame(line.path, box, areaMm2, page) };
  });
}

/**
 * Whether one line lies inside another.
 *
 * @param inner - The smaller one.
 * @param outer - The larger one.
 * @returns True when most of it is inside.
 */
function isInside(inner: Measured, outer: Measured): boolean {
  const [a, b] = [inner.box, outer.box];
  const slack = (b.maxX - b.minX + b.maxY - b.minY) * SHAPE_TOLERANCE_SHARE;
  if (a.minX < b.minX - slack || a.maxX > b.maxX + slack) return false;
  if (a.minY < b.minY - slack || a.maxY > b.maxY + slack) return false;
  const step = Math.max(1, Math.floor(inner.points.length / INSIDE_SAMPLES));
  // Middles between points: corners of the two lines often lie on each other.
  const samples = inner.points
    .slice(1)
    .map((p, i) => ({ x: (p.x + inner.points[i]!.x) / 2, y: (p.y + inner.points[i]!.y) / 2 }))
    .filter((_, i) => i % step === 0);
  return samples.filter((p) => pointInPolygon(p, outer.points)).length >= INSIDE_SHARE * samples.length;
}

/**
 * Whether two lines are the same one drawn twice, as a fill and as a stroke.
 *
 * @param a - One line.
 * @param b - The other.
 * @param gap - Largest difference of their boxes.
 * @returns True for a copy.
 */
function isCopy(a: Measured, b: Measured, gap: number): boolean {
  const sides = ["minX", "minY", "maxX", "maxY"] as const;
  return (
    sides.every((side) => Math.abs(a.box[side] - b.box[side]) <= gap) &&
    Math.abs(a.areaMm2 - b.areaMm2) <= SHAPE_TOLERANCE_SHARE * a.areaMm2
  );
}

/**
 * Makes a piece of a measured line.
 *
 * @param found - The line.
 * @param id - Its id in this import.
 * @param inner - The line inside that belongs to it.
 * @returns The piece.
 */
function toOutline(found: Measured, id: string, inner?: Measured): PieceOutline {
  const { line, isFrame } = found;
  const box = boundsOf(pointsAlong(line.path, SIZE_TOLERANCE_MM));
  const name = line.name ?? inner?.line.name;
  return {
    id,
    ...(name ? { name } : {}),
    outline: line.path,
    ...(inner ? { inner: inner.line.path } : {}),
    widthMm: box.maxX - box.minX,
    heightMm: box.maxY - box.minY,
    isPageFrame: isFrame,
  };
}

/**
 * Groups large closed lines into pieces: an outer line, perhaps with the largest one directly inside it.
 *
 * @param lines - The lines, in drawing order.
 * @returns The pieces and how many lines are in none.
 */
function groupPieces(lines: readonly Measured[]): FoundPieces {
  const frames = lines.filter((line) => line.isFrame);
  const inner = new Map<Measured, Measured>();
  const outer: Measured[] = [];
  const bySize = lines.filter((line) => !line.isFrame).sort((a, b) => b.areaMm2 - a.areaMm2);
  for (const line of bySize) {
    const around = outer.find((other) => isInside(line, other));
    if (!around) outer.push(line);
    else if (!inner.has(around) && line.areaMm2 >= PAIR_AREA_SHARE * around.areaMm2) inner.set(around, line);
  }
  const shown = lines.filter((line) => frames.includes(line) || outer.includes(line));
  return {
    pieces: shown.map((line, i) => toOutline(line, `o${i + 1}`, inner.get(line))),
    otherLines: lines.length - shown.length - inner.size,
  };
}

/**
 * Takes every closed line as a piece, for files whose lines say what they are.
 *
 * @param lines - Closed lines.
 * @returns The pieces.
 * @throws {ImportError} IMPORT_TOO_COMPLEX for too many lines.
 */
export function allPieces(lines: readonly DrawnLine[]): PieceOutline[] {
  if (lines.length > IMPORT_GEOMETRY_LIMITS.closedLines) throw new ImportError("IMPORT_TOO_COMPLEX");
  const closed = lines.map((line) => ({ ...line, path: closedPath(line.path, 0) }));
  return measured(closed, undefined).map((line, i) => toOutline(line, `o${i + 1}`));
}

/**
 * Finds the pieces of a drawing.
 *
 * @param lines - Its lines, in drawing order.
 * @param page - Its page, if it has one.
 * @returns The pieces and how many lines are in none.
 * @throws {ImportError} IMPORT_TOO_COMPLEX for too many large closed lines.
 */
export function findPieces(lines: readonly DrawnLine[], page: PageSize | undefined): FoundPieces {
  const gap = extentOf(lines.map((line) => line.path)) * TOUCH_SHARE;
  if (gap <= 0 || !Number.isFinite(gap)) return { pieces: [], otherLines: lines.length };
  const joined = joinLines(
    lines.filter((line) => !line.isClosed),
    gap,
  );
  const drawn = lines.filter((line) => line.isClosed);
  const closed = drawn.map((line) => ({ ...line, path: closedPath(line.path, gap) }));
  const all = measured([...closed, ...joined.filter((line) => line.isClosed)], page);
  const largest = all.reduce((most, line) => (line.isFrame ? most : Math.max(most, line.areaMm2)), 0);
  const large = all.filter((line) => line.areaMm2 > 0 && line.areaMm2 >= MIN_AREA_SHARE * largest);
  if (large.length > IMPORT_GEOMETRY_LIMITS.closedLines) throw new ImportError("IMPORT_TOO_COMPLEX");
  const single = large.filter((line, i) => !large.slice(0, i).some((other) => isCopy(other, line, gap)));
  const { pieces, otherLines } = groupPieces(single);
  const openLines = joined.filter((line) => !line.isClosed).length;
  return { pieces, otherLines: otherLines + openLines + all.length - single.length };
}
