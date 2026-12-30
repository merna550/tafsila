/** Makes a pattern document from the chosen lines of an imported file (FR-EDIT-10, issue #551). */
import { defaultGrainLine } from "@tafsila/engine/drawing";
import { samePoint, splitSegmentAt } from "@tafsila/engine/geometry";
import {
  DEFAULT_SEAM_ALLOWANCE_MM,
  MAX_TITLE_LENGTH,
  PATTERN_DOCUMENT_MAX_VALUE,
  PATTERN_DOCUMENT_VERSION,
  type DocumentEdge,
  type DocumentNode,
  type DocumentPiece,
  type Path,
  type PatternDocument,
  type Point,
  type Segment,
} from "@tafsila/schemas";
import { finishPiece } from "../adapter";
import { CONSTRUCTION_LAYER } from "../layers";
import { openPatternDocument, PatternDocumentError } from "../migrate";
import { nodesToPath, pathToNodes } from "../outline";
import { ImportError } from "./errors";
import { IMPORT_GEOMETRY_LIMITS } from "./limits";
import { boundsOf, flattened, mapPath } from "./lines";
import { cleanName } from "./names";
import { isSameLine, stitchLineInside } from "./stitch-line";
import type { ImportChoice, MadeImport, RefusedPiece, RefusedReason } from "./types";

/** Id of the layer the pieces open on. */
const PIECES_LAYER_ID = "pieces";
/** Printed as the size: the file does not say it. */
const NO_SIZE = "-";
/** Title of a document whose file name is empty. */
const NO_TITLE = "SVG";
/** How far the new cut line may be from the one of the file, mm. */
const CUT_LINE_LIMIT_MM = 0.1;
/** Largest allowance inside a line, mm. */
const MAX_ALLOWANCE_MM = 100;
/** A piece smaller than this on a side is a wrong size, mm. */
const MIN_PIECE_MM = 1;
/** Coordinates are stored in steps of this part of a mm; the rest is noise and makes the file large. */
const STEPS_PER_MM = 10_000;
/** Straight parts of a curve stay this close to it when a piece is measured, mm. */
const MEASURE_TOLERANCE_MM = 0.01;
/** A line that turns by more than this has a corner, where an edge ends, degrees. */
const CORNER_DEG = 20;
/** Degrees in half a turn. */
const HALF_TURN_DEG = 180;
/** The cosine of the turn of a corner. */
const CORNER_COS = Math.cos((CORNER_DEG * Math.PI) / HALF_TURN_DEG);

/** The document with one piece per entry. */
type NewPieces = readonly DocumentPiece[];

/**
 * A coordinate as it is stored.
 *
 * @param value - The coordinate, mm.
 * @returns It in steps of 0.0001 mm.
 */
function stored(value: number): number {
  return Math.round(value * STEPS_PER_MM) / STEPS_PER_MM;
}

/**
 * Makes points closer than 0.01 mm one, and gives a line of one curve a second node.
 *
 * @param path - A closed line.
 * @returns The line; a segment starts where the one before it is taken to end.
 */
function withoutNearPoints(path: Path): Path {
  const kept: Segment[] = [];
  let from = path[0]!.from;
  for (const segment of path) {
    const isShort = samePoint(segment.to, from);
    const isLoop = segment.kind === "cubic" && flattened([segment], MEASURE_TOLERANCE_MM).length > 2;
    if (isShort && !isLoop) continue;
    kept.push({ ...segment, from });
    from = segment.to;
  }
  const [only] = kept;
  return kept.length === 1 && only ? splitSegmentAt(only, 1 / 2) : kept;
}

/**
 * The first point of a side that is not at its start, to know its direction.
 *
 * @param start - Where the side starts.
 * @param points - Its handles and its end, from there.
 * @returns The direction, not of length 1.
 */
function directionFrom(start: Point, points: readonly (Point | undefined)[]): Point {
  const next = points.find((p) => p && !samePoint(p, start));
  return next ? { x: next.x - start.x, y: next.y - start.y } : { x: 0, y: 0 };
}

/**
 * Whether the line turns sharply at a node.
 *
 * @param nodes - The nodes.
 * @param index - The node.
 * @returns True for a corner.
 */
function isCorner(nodes: readonly DocumentNode[], index: number): boolean {
  const node = nodes[index]!;
  const before = nodes[(index + nodes.length - 1) % nodes.length]!;
  const after = nodes[(index + 1) % nodes.length]!;
  const back = directionFrom(node.at, [node.in, before.out, before.at]);
  const ahead = directionFrom(node.at, [node.out, after.in, after.at]);
  const size = Math.hypot(back.x, back.y) * Math.hypot(ahead.x, ahead.y);
  return -(back.x * ahead.x + back.y * ahead.y) < CORNER_COS * size;
}

/**
 * One edge between each two corners, or one around a line without any.
 *
 * @param nodes - The nodes.
 * @returns The edges.
 */
function edgesOf(nodes: readonly DocumentNode[]): DocumentEdge[] {
  const corners = nodes.filter((_, i) => isCorner(nodes, i));
  const ends = corners.length > 0 ? corners : nodes.slice(0, 1);
  return ends.map((node, i) => ({
    id: `e${i}`,
    fromNode: node.id,
    toNode: ends[(i + 1) % ends.length]!.id,
    kind: "other",
  }));
}

/** A piece that is being made. */
interface PieceInput {
  /** Its id in the document. */
  readonly id: string;
  /** Its name, in both languages. */
  readonly name: DocumentPiece["name"];
  /** The stitch line, mm, at its place in the file. */
  readonly stitch: Path;
}

/**
 * Makes a piece whose own coordinates start at the corner of its box; its place on the canvas is the one in the file.
 *
 * @param input - The id, the name and the line.
 * @returns The piece.
 * @throws {ImportError} IMPORT_OUT_OF_RANGE when it is too small, IMPORT_TOO_COMPLEX for too many nodes.
 */
function toPiece({ id, name, stitch }: PieceInput): DocumentPiece {
  const line = withoutNearPoints(stitch);
  if (line.length > IMPORT_GEOMETRY_LIMITS.nodesPerPiece) throw new ImportError("IMPORT_TOO_COMPLEX");
  const box = boundsOf(flattened(line, MEASURE_TOLERANCE_MM));
  const isTooSmall = box.maxX - box.minX < MIN_PIECE_MM || box.maxY - box.minY < MIN_PIECE_MM;
  if (line.length < 2 || isTooSmall) throw new ImportError("IMPORT_OUT_OF_RANGE");
  const local = mapPath(line, ({ x, y }) => ({ x: stored(x - box.minX), y: stored(y - box.minY) }));
  const nodes = pathToNodes(local);
  return {
    id,
    layerId: PIECES_LAYER_ID,
    name,
    cut: { quantity: 1, onFold: false, mirror: false, fabric: "main" },
    placement: { x: box.minX, y: box.minY, rotationDeg: 0 },
    nodes,
    edges: edgesOf(nodes),
    notches: [],
    grainLine: defaultGrainLine(nodesToPath(nodes)),
    darts: [],
    marks: [],
    labels: [],
    bodyLines: [],
  };
}

/**
 * Moves the pieces so that the first one starts at the corner of the canvas.
 *
 * @param pieces - The pieces at their places in the file.
 * @returns The pieces; they lie to each other as before.
 */
function fromCanvasCorner(pieces: NewPieces): DocumentPiece[] {
  const { minX, minY } = boundsOf(pieces.map((piece) => piece.placement));
  return pieces.map((piece) => ({
    ...piece,
    placement: { x: stored(piece.placement.x - minX), y: stored(piece.placement.y - minY), rotationDeg: 0 },
  }));
}

/**
 * The document around some pieces.
 *
 * @param choice - The title, the size and the allowance.
 * @param pieces - The pieces.
 * @returns The document.
 */
function documentOf(
  { title, unitMm, correction, allowance }: ImportChoice,
  pieces: NewPieces,
): PatternDocument {
  const own = allowance.kind === "with" ? { other: allowance.mm } : {};
  return {
    format: "tafsila.pattern-document",
    schemaVersion: PATTERN_DOCUMENT_VERSION,
    unit: "mm",
    title: cleanName(title, MAX_TITLE_LENGTH) ?? NO_TITLE,
    sizeLabel: NO_SIZE,
    origin: { kind: "import", fileType: "svg", scale: unitMm * correction },
    settings: { seamAllowanceMm: { ...DEFAULT_SEAM_ALLOWANCE_MM, ...own } },
    variables: [],
    layers: [
      { id: PIECES_LAYER_ID, name: "pieces", visible: true, locked: false, kind: "pieces" },
      CONSTRUCTION_LAYER,
    ],
    references: [],
    pieces: fromCanvasCorner(pieces),
    lines: [],
    guides: [],
  };
}

/**
 * Makes one piece. With an allowance inside the line, the stitch line is worked out and the engine's cut line around it
 * must be the line of the file.
 *
 * @param choice - The answers.
 * @param line - The line of the file at the right size.
 * @param input - Id and name.
 * @returns The piece, or why there is none.
 */
function makePiece(
  choice: ImportChoice,
  line: Path,
  input: Omit<PieceInput, "stitch">,
): DocumentPiece | RefusedReason {
  const { allowance } = choice;
  if (allowance.kind === "without") return toPiece({ ...input, stitch: line });
  const stitch = stitchLineInside(line, allowance.mm);
  if (!stitch) return "NO_STITCH_LINE";
  const piece = toPiece({ ...input, stitch });
  const finished = finishPiece(documentOf(choice, [piece]), piece.id)!;
  const { x, y } = piece.placement;
  const cut = mapPath(finished.piece.cutPath, (p) => ({ x: p.x + x, y: p.y + y }));
  const isKept = finished.cutLine === "engine" && isSameLine(cut, line, CUT_LINE_LIMIT_MM);
  return isKept ? piece : "CUT_LINE_MOVED";
}

/**
 * The names of the pieces: cleaned, numbered when the file repeats one, and a plain number without one.
 *
 * @param names - The names from the file.
 * @returns One name for each piece, in both languages.
 */
function pieceNames(names: readonly (string | undefined)[]): DocumentPiece["name"][] {
  const uses = new Map<string, number>();
  return names.map((raw, i) => {
    const name = cleanName(raw);
    if (name === undefined) return { ar: `قطعة ${i + 1}`, en: `Piece ${i + 1}` };
    const count = (uses.get(name) ?? 0) + 1;
    uses.set(name, count);
    const text = count === 1 ? name : `${name} ${count}`;
    return { ar: text, en: text };
  });
}

/**
 * Refuses sizes that cannot be a pattern before anything is calculated with them.
 *
 * @param choice - The answers.
 * @throws {ImportError} IMPORT_OUT_OF_RANGE or IMPORT_NO_PIECES.
 */
function checkChoice({ correction, unitMm, allowance, pieces }: ImportChoice): void {
  if (pieces.length === 0) throw new ImportError("IMPORT_NO_PIECES");
  if (pieces.length > IMPORT_GEOMETRY_LIMITS.closedLines) throw new ImportError("IMPORT_TOO_COMPLEX");
  const scale = unitMm * correction;
  const mm = allowance.kind === "with" ? allowance.mm : 1;
  const isUsable = correction > 0 && scale > 0 && Number.isFinite(scale) && mm > 0 && mm <= MAX_ALLOWANCE_MM;
  if (!isUsable) throw new ImportError("IMPORT_OUT_OF_RANGE");
}

/**
 * Makes the document from the answers of the user. A piece that cannot be made exactly is refused with its reason; it is
 * never changed in silence.
 *
 * @param choice - The answers.
 * @returns The document and the refused pieces.
 * @throws {ImportError} When nothing was chosen, a number cannot be a size, or a limit is passed.
 */
export function makeImportDocument(choice: ImportChoice): MadeImport {
  checkChoice(choice);
  const { correction, allowance } = choice;
  const lines = choice.pieces.map(({ outline, inner }) =>
    mapPath((allowance.kind === "without" ? inner : undefined) ?? outline, (p) => ({
      x: p.x * correction,
      y: p.y * correction,
    })),
  );
  const nodeCount = lines.reduce((sum, line) => sum + withoutNearPoints(line).length, 0);
  if (nodeCount > IMPORT_GEOMETRY_LIMITS.nodes) throw new ImportError("IMPORT_TOO_COMPLEX");
  const box = boundsOf(lines.flatMap((line) => flattened(line, MEASURE_TOLERANCE_MM)));
  const size = Math.max(box.maxX - box.minX, box.maxY - box.minY);
  if (!Number.isFinite(size) || size > PATTERN_DOCUMENT_MAX_VALUE)
    throw new ImportError("IMPORT_OUT_OF_RANGE");
  const names = pieceNames(choice.pieces.map((piece) => piece.name));
  const made = lines.map((line, i) => makePiece(choice, line, { id: `p${i + 1}`, name: names[i]! }));
  const refused = made.flatMap((result, i): RefusedPiece[] =>
    typeof result === "string" ? [{ id: choice.pieces[i]!.id, reason: result }] : [],
  );
  const pieces = made.filter((result) => typeof result !== "string");
  if (pieces.reduce((sum, piece) => sum + piece.nodes.length, 0) > IMPORT_GEOMETRY_LIMITS.nodes)
    throw new ImportError("IMPORT_TOO_COMPLEX");
  return { document: pieces.length > 0 ? checked(documentOf(choice, pieces)) : null, refused };
}

/**
 * Checks the finished document with the rules every stored document must keep.
 *
 * @param doc - The document.
 * @returns The same document.
 * @throws {ImportError} IMPORT_OUT_OF_RANGE when it breaks one: only sizes can.
 */
function checked(doc: PatternDocument): PatternDocument {
  try {
    return openPatternDocument(doc);
  } catch (error) {
    if (error instanceof PatternDocumentError) throw new ImportError("IMPORT_OUT_OF_RANGE");
    throw error;
  }
}
