/** Joins open lines whose ends touch: many programs write every side of a piece as a path of its own (issue #551). */
import { reversePath } from "@tafsila/engine/geometry";
import type { Path, Point, Segment } from "@tafsila/schemas";
import type { DrawnLine } from "./types";

/**
 * The number of an end of a line: twice the index of the line, plus 1 for its last point.
 *
 * @param line - Index of the line.
 * @param isLast - Whether it is the last point.
 * @returns The number.
 */
const endOf = (line: number, isLast: boolean): number => 2 * line + (isLast ? 1 : 0);

/**
 * The place of an end.
 *
 * @param lines - The lines.
 * @param end - The end.
 * @returns Its point.
 */
function placeOf(lines: readonly DrawnLine[], end: number): Point {
  const { path } = lines[Math.floor(end / 2)]!;
  return end % 2 === 0 ? path[0]!.from : path.at(-1)!.to;
}

/**
 * The only end that touches each end; an end that touches two others has none, because either could be meant.
 *
 * @param places - The place of each end.
 * @param gap - Largest distance of two ends that touch, above 0.
 * @returns For each end the other one, or undefined.
 */
function touchingEnds(places: readonly Point[], gap: number): (number | undefined)[] {
  const cells = new Map<string, number[]>();
  /**
   * The cell of a coordinate.
   *
   * @param value - The coordinate.
   * @returns Its index. A cell is half a gap wide, so all ends in it touch each other: an end in a crowded cell is
   *   settled by its own cell, and the search stays fast however many ends a file puts in one place.
   */
  const cellOf = (value: number): number => Math.floor((2 * value) / gap);
  places.forEach(({ x, y }, end) => {
    const key = `${cellOf(x)}:${cellOf(y)}`;
    const cell = cells.get(key);
    if (cell) cell.push(end);
    else cells.set(key, [end]);
  });
  // The own cell first; touching ends are at most two cells apart.
  const around = [0, 1, 2].flatMap((cells) => (cells ? [cells, -cells] : [cells]));
  /**
   * The ends near one end; the search stops at the second.
   *
   * @param end - The end.
   * @returns At most two ends.
   */
  const near = (end: number): number[] => {
    const { x, y } = places[end]!;
    const found: number[] = [];
    for (const [dx, dy] of around.flatMap((a) => around.map((b) => [a, b] as const))) {
      for (const other of cells.get(`${cellOf(x) + dx}:${cellOf(y) + dy}`) ?? []) {
        const place = places[other]!;
        if (other !== end && Math.hypot(place.x - x, place.y - y) <= gap) found.push(other);
        if (found.length === 2) return found;
      }
    }
    return found;
  };
  const only = places.map((_, end) => near(end)).map((found) => (found.length === 1 ? found[0] : undefined));
  return only.map((other, end) => (other !== undefined && only[other] === end ? other : undefined));
}

/**
 * Lets a line start exactly where another one ends.
 *
 * @param path - The line.
 * @param from - The new start; none for the first line.
 * @returns The line.
 */
function startingAt(path: Path, from: Point | undefined): Path {
  if (!from) return path;
  return path.map((segment, i): Segment => (i === 0 ? { ...segment, from } : segment));
}

/**
 * Lets a closed line end exactly where it starts. A gap larger than the tolerance gets a straight side, as SVG draws it.
 *
 * @param path - A line that is meant to be closed.
 * @param gap - Largest gap that is only rounding.
 * @returns The closed line.
 */
export function closedPath(path: Path, gap: number): Path {
  const { from } = path[0]!;
  const { to } = path.at(-1)!;
  if (from.x === to.x && from.y === to.y) return path;
  if (path.length > 1 && Math.hypot(from.x - to.x, from.y - to.y) <= gap)
    return path.map((segment, i) => (i === path.length - 1 ? { ...segment, to: from } : segment));
  return [...path, { kind: "line", from: to, to: from }];
}

/**
 * Joins open lines into longer ones and closes those that return to their start.
 *
 * @param lines - Open lines.
 * @param gap - Largest distance of two ends that touch, above 0.
 * @returns The lines; a joined one carries the first name of its parts.
 */
export function joinLines(lines: readonly DrawnLine[], gap: number): DrawnLine[] {
  const partner = touchingEnds(
    lines.flatMap((_, i) => [placeOf(lines, endOf(i, false)), placeOf(lines, endOf(i, true))]),
    gap,
  );
  const used = new Set<number>();
  /**
   * Follows the touching ends from one end.
   *
   * @param first - Where the chain starts.
   * @returns The joined line.
   */
  const follow = (first: number): DrawnLine => {
    const parts: Path[] = [];
    let name: string | undefined;
    let end: number | undefined = first;
    let last: number = first;
    while (end !== undefined && !used.has(Math.floor(end / 2))) {
      const index = Math.floor(end / 2);
      const isForward = end % 2 === 0;
      const line = lines[index]!;
      used.add(index);
      name ??= line.name;
      parts.push(startingAt(isForward ? line.path : reversePath(line.path), parts.at(-1)?.at(-1)?.to));
      last = endOf(index, isForward);
      end = partner[last];
    }
    const path = parts.flat();
    const isClosed = partner[last] === first;
    return { path: isClosed ? closedPath(path, gap) : path, isClosed, ...(name ? { name } : {}) };
  };
  const joined: DrawnLine[] = [];
  /**
   * Starts a chain, unless its line is already part of one.
   *
   * @param end - Where it starts.
   */
  const start = (end: number): void => {
    if (!used.has(Math.floor(end / 2))) joined.push(follow(end));
  };
  // Open chains first, from a free end; what is left are closed rounds.
  partner.forEach((other, end) => (other === undefined ? start(end) : undefined));
  partner.forEach((_, end) => start(end));
  return joined;
}
