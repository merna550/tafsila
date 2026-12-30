/** Reads the plain data of an SVG file into lines at true size and finds the pieces among them (FR-EDIT-10, issue #551). */
import { ImportError } from "../errors";
import { IMPORT_GEOMETRY_LIMITS } from "../limits";
import { mapPath } from "../lines";
import { allPieces, findPieces } from "../outlines";
import type { DrawnLine, ImportedDrawing, SvgFileData, SvgGroup, SvgShape } from "../types";
import { IDENTITY, isFiniteMatrix, mapPoint, multiply, parseTransform, type Matrix } from "./matrix";
import { isFiniteSegment, type SubPath } from "./path-data";
import { readShape } from "./shapes";
import { drawingScale, type DrawingScale } from "./units";

/** Id of a stitch line in the files we export (`packages/engine/src/render/layers.ts`). */
const OWN_STITCH_ID = /^piece-(.{1,60})-stitch$/;
/** Ids of our files that are no line of a piece: the cut line, which follows from the stitch line, the grid and the scale. */
const OWN_HELPER_ID = /^grid-|-cut$|-scale-(?:square|ticks)$/;

/** The lines of a file and what could not be read. */
interface FileLines {
  /** The lines, mm, by the shape they come from. */
  readonly byShape: ReadonlyMap<SvgShape, readonly DrawnLine[]>;
  /** Number of shapes that cannot be read exactly. */
  readonly unreadable: number;
}

/**
 * The map of each group with all groups around it.
 *
 * @param groups - The groups; each comes after the one around it.
 * @returns Their maps, null where a transform cannot be read.
 */
function groupMatrices(groups: readonly SvgGroup[]): (Matrix | null)[] {
  const matrices: (Matrix | null)[] = [];
  for (const { parent, transform } of groups) {
    const outer = parent < 0 ? IDENTITY : (matrices[parent] ?? null);
    const own = parseTransform(transform);
    matrices.push(outer && own ? multiply(outer, own) : null);
  }
  return matrices;
}

/** How the units of a shape become mm. */
interface Placing {
  /** The map of each group, null where it cannot be read. */
  readonly groups: readonly (Matrix | null)[];
  /** From units of the file to mm. */
  readonly toMm: Matrix;
}

/**
 * The map of a shape to its place at true size.
 *
 * @param shape - The shape.
 * @param placing - The groups and the size.
 * @returns The map, or null when a transform cannot be read or a number is not finite.
 */
function matrixOf({ group, transform }: SvgShape, { groups, toMm }: Placing): Matrix | null {
  const around = group < 0 ? IDENTITY : (groups[group] ?? null);
  const own = parseTransform(transform);
  if (!around || !own) return null;
  const matrix = multiply(toMm, multiply(around, own));
  return isFiniteMatrix(matrix) ? matrix : null;
}

/**
 * Places the lines of a shape.
 *
 * @param shape - The shape, for its name.
 * @param lines - Its lines in its own units.
 * @param matrix - Its place.
 * @returns The lines, or null when a number is no longer finite: a shape is never read by half.
 */
function placedLines({ name }: SvgShape, lines: readonly SubPath[], matrix: Matrix): DrawnLine[] | null {
  const placed: DrawnLine[] = [];
  for (const { path, isClosed } of lines) {
    const moved = mapPath(path, (point) => mapPoint(matrix, point));
    if (!moved.every(isFiniteSegment)) return null;
    placed.push({ path: moved, isClosed, ...(name ? { name } : {}) });
  }
  return placed;
}

/**
 * Reads every shape at true size.
 *
 * @param data - The file.
 * @param scale - The mm of one unit.
 * @returns The lines.
 * @throws {ImportError} IMPORT_TOO_COMPLEX for too many path commands.
 */
function readLines({ groups, shapes }: SvgFileData, scale: DrawingScale): FileLines {
  const placing: Placing = { groups: groupMatrices(groups), toMm: [scale.x, 0, 0, scale.y, 0, 0] };
  const byShape = new Map<SvgShape, readonly DrawnLine[]>();
  let commands = 0;
  for (const shape of shapes) {
    const read = readShape(shape);
    commands += read?.commands ?? 0;
    if (commands > IMPORT_GEOMETRY_LIMITS.commands) throw new ImportError("IMPORT_TOO_COMPLEX");
    const matrix = matrixOf(shape, placing);
    const lines = read && matrix ? placedLines(shape, read.lines, matrix) : null;
    if (lines) byShape.set(shape, lines);
  }
  return { byShape, unreadable: shapes.length - byShape.size };
}

/**
 * Takes the stitch lines of a file we exported.
 *
 * @param byShape - The lines of the file.
 * @returns The pieces and the number of other lines, or null for any other file.
 */
function ownPieces(byShape: FileLines["byShape"]): ReturnType<typeof findPieces> | null {
  const stitch: DrawnLine[] = [];
  let otherLines = 0;
  for (const [{ id = "" }, lines] of byShape) {
    const name = OWN_STITCH_ID.exec(id)?.[1];
    if (name !== undefined) stitch.push(...lines.map((line) => ({ ...line, name })));
    else if (!OWN_HELPER_ID.test(id)) otherLines += lines.length;
  }
  return stitch.length > 0 ? { pieces: allPieces(stitch), otherLines } : null;
}

/**
 * Reads a file that the page parsed.
 *
 * @param data - The file as plain data.
 * @returns Its possible pieces, its size and what is left out.
 * @throws {ImportError} IMPORT_NO_PIECES without a closed line, IMPORT_TOO_COMPLEX above a limit.
 */
export function readSvgDrawing(data: SvgFileData): ImportedDrawing {
  const scale = drawingScale(data.root);
  const { byShape, unreadable } = readLines(data, scale);
  const own = ownPieces(byShape);
  const { pieces, otherLines } = own ?? findPieces([...byShape.values()].flat(), scale.page);
  if (pieces.length === 0) throw new ImportError("IMPORT_NO_PIECES");
  return {
    unitMm: scale.x,
    // A style sheet we do not apply may scale the drawing.
    isSizeKnown: scale.isKnown && data.leftOut.styles === 0,
    isOwnFile: own !== null,
    pieces,
    leftOut: { ...data.leftOut, lines: otherLines, unreadable },
  };
}
