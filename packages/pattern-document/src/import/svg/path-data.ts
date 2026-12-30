/** Turns the `d` of a path into lines and cubics in units of the file (issue #551). */
import { arcToCubics } from "@tafsila/engine/geometry";
import type { Path, Point, Segment } from "@tafsila/schemas";
import svgpath from "svgpath";
import { mapPoint, radians, type Matrix } from "./matrix";

/** One part of a path, from a move to the next. */
export interface SubPath {
  /** Its segments; never empty. */
  readonly path: Path;
  /** Whether the file closes it. */
  readonly isClosed: boolean;
}

/** The parts of a path and what they cost. */
export interface ReadPath {
  /** The parts. */
  readonly lines: readonly SubPath[];
  /** Number of commands. */
  readonly commands: number;
}

/** Handles of a cubic lie one of this many parts of the way from the control point of the same quadratic to its ends. */
const HANDLE_PARTS = 3;

/**
 * A point.
 *
 * @param x - Across.
 * @param y - Down.
 * @returns The point.
 */
const at = (x: number | undefined, y: number | undefined): Point => ({ x: x ?? NaN, y: y ?? NaN });

/**
 * A point between two others.
 *
 * @param from - The first.
 * @param to - The second.
 * @param share - How far from the first, 0 to 1.
 * @returns The point.
 */
function between(from: Point, to: Point, share: number): Point {
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
}

/** The part of an ellipse an arc command draws, on the unit circle. */
interface UnitArc {
  /** From the unit circle to the ellipse. */
  readonly ellipse: Matrix;
  /** Start angle, radians. */
  readonly fromRad: number;
  /** End angle, radians. */
  readonly toRad: number;
}

/**
 * Finds the centre of an arc command (SVG 2, appendix B.2.4).
 *
 * @param from - The current point.
 * @param to - The end point.
 * @param numbers - Radii, rotation and the two flags.
 * @returns The arc on the unit circle.
 */
function unitArc(from: Point, to: Point, numbers: readonly number[]): UnitArc {
  const [rx = 0, ry = 0, degrees = 0, isLarge, isSweep] = numbers;
  const cos = Math.cos(radians(degrees));
  const sin = Math.sin(radians(degrees));
  const half = { x: (from.x - to.x) / 2, y: (from.y - to.y) / 2 };
  // Half the chord, on the unit circle.
  const chord = {
    x: (cos * half.x + sin * half.y) / Math.abs(rx),
    y: (cos * half.y - sin * half.x) / Math.abs(ry),
  };
  const lengthSq = chord.x ** 2 + chord.y ** 2;
  // Radii too small for the chord grow until they fit.
  const grow = Math.max(1, Math.sqrt(lengthSq));
  const [a, b] = [Math.abs(rx) * grow, Math.abs(ry) * grow];
  const [x, y] = [chord.x / grow, chord.y / grow];
  const root = Math.sqrt(Math.max(0, 1 / (x ** 2 + y ** 2) - 1));
  const side = isLarge === isSweep ? -root : root;
  const center = { x: side * y, y: -side * x };
  const fromRad = Math.atan2(y - center.y, x - center.x);
  const endRad = Math.atan2(-y - center.y, -x - center.x);
  const turn = 2 * Math.PI;
  const sweep = (endRad - fromRad + turn) % turn;
  const ellipse: Matrix = [cos * a, sin * a, -sin * b, cos * b, 0, 0];
  const shift = mapPoint(ellipse, center);
  const middle = between(from, to, 1 / 2);
  return {
    ellipse: [cos * a, sin * a, -sin * b, cos * b, middle.x + shift.x, middle.y + shift.y],
    fromRad,
    toRad: fromRad + (isSweep ? sweep : sweep - turn),
  };
}

/**
 * Draws an arc command with the engine's arcs: `svgpath` uses one cubic per quarter turn, which is 0.3 mm off on the hem
 * of a circle skirt.
 *
 * @param from - The current point.
 * @param numbers - The seven numbers of the command.
 * @returns The cubics; a line when a radius is 0.
 */
function drawArc(from: Point, numbers: readonly number[]): Segment[] {
  const [rx, ry, , , , x, y] = numbers;
  const to = at(x, y);
  if (from.x === to.x && from.y === to.y) return [];
  if (!rx || !ry) return [{ kind: "line", from, to }];
  const { ellipse, fromRad, toRad } = unitArc(from, to, numbers);
  if (!Number.isFinite(toRad - fromRad) || fromRad === toRad) return [{ kind: "line", from, to }];
  const arcs = arcToCubics({ center: { x: 0, y: 0 }, radiusMm: 1, fromRad, toRad });
  return arcs.map((arc, i) => ({
    kind: "cubic",
    from: i === 0 ? from : mapPoint(ellipse, arc.from),
    c1: mapPoint(ellipse, arc.c1),
    c2: mapPoint(ellipse, arc.c2),
    to: i === arcs.length - 1 ? to : mapPoint(ellipse, arc.to),
  }));
}

/**
 * Draws a straight side: `L`, `H` or `V`.
 *
 * @param from - The current point.
 * @param to - The end; a coordinate the command does not have stays as it is.
 * @returns The side.
 */
function drawLine(from: Point, to: Partial<Point>): Segment[] {
  return [{ kind: "line", from, to: { ...from, ...to } }];
}

/**
 * Draws a cubic.
 *
 * @param from - The current point.
 * @param numbers - The two control points and the end.
 * @returns The curve.
 */
function drawCubic(from: Point, [x1, y1, x2, y2, x, y]: readonly number[]): Segment[] {
  return [{ kind: "cubic", from, c1: at(x1, y1), c2: at(x2, y2), to: at(x, y) }];
}

/**
 * Draws a quadratic as the cubic that is exactly the same curve.
 *
 * @param from - The current point.
 * @param numbers - The control point and the end.
 * @returns The curve.
 */
function drawQuadratic(from: Point, [x1, y1, x, y]: readonly number[]): Segment[] {
  const [control, to] = [at(x1, y1), at(x, y)];
  const c1 = between(control, from, 1 / HANDLE_PARTS);
  return [{ kind: "cubic", from, c1, c2: between(control, to, 1 / HANDLE_PARTS), to }];
}

/**
 * Draws one absolute command, after `svgpath` made them absolute and wrote out the short ones.
 *
 * @param name - Its letter.
 * @param from - The current point.
 * @param numbers - Its numbers.
 * @returns The segments, or null for a letter that draws nothing we know or a number that is not finite.
 */
function drawCommand(name: string, from: Point, numbers: readonly number[]): Segment[] | null {
  const [x = NaN, y = NaN] = numbers;
  const drawers: Readonly<Record<string, () => Segment[]>> = {
    L: () => drawLine(from, { x, y }),
    H: () => drawLine(from, { x }),
    V: () => drawLine(from, { y: x }),
    C: () => drawCubic(from, numbers),
    Q: () => drawQuadratic(from, numbers),
    A: () => drawArc(from, numbers),
  };
  const drawn = Object.hasOwn(drawers, name) ? drawers[name]!() : null;
  return drawn?.every(isFiniteSegment) ? drawn : null;
}

/**
 * Whether a segment has only numbers to calculate with.
 *
 * @param segment - The segment.
 * @returns False when one is infinite or no number.
 */
export function isFiniteSegment(segment: Segment): boolean {
  const { from, to } = segment;
  const handles = segment.kind === "cubic" ? [segment.c1, segment.c2] : [];
  return [from, to, ...handles].every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y));
}

/**
 * Splits absolute commands into parts and draws them.
 *
 * @param commands - The commands of `svgpath`.
 * @returns The parts, or null for a command SVG does not have or a number that is not finite.
 */
function drawCommands(commands: readonly (readonly (string | number)[])[]): SubPath[] | null {
  const lines: { path: Segment[]; isClosed: boolean }[] = [{ path: [], isClosed: false }];
  let start = at(0, 0);
  let current = start;
  for (const [name, ...rest] of commands) {
    const numbers = rest as number[];
    if (name === "M" || name === "Z") {
      lines.at(-1)!.isClosed = name === "Z";
      if (name === "M") start = at(numbers[0], numbers[1]);
      current = start;
      lines.push({ path: [], isClosed: false });
      continue;
    }
    const drawn = drawCommand(String(name), current, numbers);
    if (!drawn) return null;
    lines.at(-1)!.path.push(...drawn);
    current = drawn.at(-1)?.to ?? current;
  }
  return lines.filter((line) => line.path.length > 0);
}

/**
 * Reads path data. A path with an error is refused whole: `svgpath` keeps the half before the error, and half a piece
 * looks like a piece.
 *
 * @param d - The attribute.
 * @returns The parts, or null when it is not completely understood.
 */
export function readPath(d: string): ReadPath | null {
  if (d.trim() === "none") return { lines: [], commands: 0 };
  const parsed = svgpath(d);
  if (parsed.err) return null;
  const { segments } = parsed.abs().unshort();
  const lines = drawCommands(segments);
  return lines && { lines, commands: segments.length };
}
