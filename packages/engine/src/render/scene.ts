/** Builds the viewer's scene from a pattern: the same layout and path data as `renderSvg`, but as data (issue #243). */
import type { Piece, PatternResult, Point, Segment } from "@tafsila/schemas";
import {
  pathLength,
  pointAtLength,
  pt,
  samplePath,
  signedArea,
  translate,
  withoutEmptySides,
} from "../geometry";
import { edgeLengthMm, edgeSegments } from "../pieces/measure";
import { fmtPoint, pathData } from "./format";
import { DEFAULT_LABEL_SIZE_MM, dartData, grainData, notchData, onSheet } from "./layers";
import type { LoneScenePiece, PatternScene, ScenePiece, SnapPoint } from "./scene-queries";
import { layoutSheet, ownPlacement, type PiecePlacement } from "./sheet-layout";

/**
 * Corners of the stitch line and notch positions of one piece, on the sheet.
 *
 * @param pl - Where the piece sits.
 * @param notches - The notches with their point on the stitch line.
 * @returns The snap points.
 */
function snapPointsOf(pl: PiecePlacement, notches: readonly { id: string; at: Point }[]): SnapPoint[] {
  const pieceId = pl.piece.id;
  const vertices = pl.piece.stitchPath.map((segment, i) => ({
    id: `${pieceId}/v${i}`,
    pieceId,
    at: onSheet(segment.from, pl),
    kind: "vertex" as const,
  }));
  const marks = notches.map((n) => ({
    id: `${pieceId}/notch:${n.id}`,
    pieceId,
    at: n.at,
    kind: "notch" as const,
  }));
  return [...vertices, ...marks];
}

/**
 * A place along an edge. In a drawing edited by hand an edge can have shrunk to one point.
 *
 * @param segments - The edge; at least one side.
 * @param lengthOf - Gives the distance from the start of the edge, from its whole length, in mm.
 * @returns The point.
 */
function pointAlong(segments: readonly Segment[], lengthOf: (totalMm: number) => number): Point {
  const sides = withoutEmptySides(segments);
  return sides.length > 0 ? pointAtLength(sides, lengthOf(pathLength(sides))) : segments[0]!.from;
}

/**
 * One notch with its drawn ticks and its point on the stitch line.
 *
 * @param pl - Where the notch's piece sits.
 * @param notch - The notch.
 * @returns The scene notch.
 */
function sceneNotch(pl: PiecePlacement, notch: Piece["notches"][number]): ScenePiece["notches"][number] {
  const edge = edgeSegments(pl.piece, notch.edgeId);
  return {
    id: notch.id,
    edgeId: notch.edgeId,
    d: notchData(pl, notch),
    at: onSheet(
      pointAlong(edge, () => notch.atMm),
      pl,
    ),
  };
}

/**
 * One piece as scene data.
 *
 * @param pl - Where the piece sits.
 * @returns The scene piece.
 */
function scenePiece(pl: PiecePlacement): ScenePiece {
  const piece = pl.piece;
  const [from, to] = piece.grainLine.map((p) => onSheet(p, pl));
  const notches = piece.notches.map((n) => sceneNotch(pl, n));
  return {
    id: piece.id,
    name: piece.name,
    cut: piece.cut,
    bboxMm: pl.size,
    cell: pl.cell,
    offset: pl.offset,
    cutD: pathData(translate(piece.cutPath, pl.offset), true),
    stitchD: pathData(translate(piece.stitchPath, pl.offset), true),
    grainD: grainData(from!, to!),
    edges: piece.edges.map((edge) => ({
      id: edge.id,
      d: pathData(translate(edgeSegments(piece, edge.id), pl.offset), false),
      ...(edge.kind === undefined ? {} : { kind: edge.kind }),
      lengthMm: edgeLengthMm(piece, edge.id),
      seamAllowanceMm: edge.seamAllowanceMm,
    })),
    notches,
    darts: piece.darts.map((dart) => ({ id: dart.id, d: dartData(pl, dart) })),
    labels: piece.labels
      .filter((label) => label.kind !== "scale-square")
      .map((label) => ({
        id: label.id,
        text: label.text,
        at: onSheet(label.at, pl),
        rotationDeg: label.rotationDeg,
        sizeMm: label.sizeMm ?? DEFAULT_LABEL_SIZE_MM,
      })),
    snapPoints: snapPointsOf(pl, notches),
  };
}

/**
 * Lays the pieces out as `renderSvg` does and returns everything the viewer draws.
 *
 * @param result - The pattern.
 * @returns A pure, JSON-serialisable scene.
 */
export function buildPatternScene(result: PatternResult): PatternScene {
  const layout = layoutSheet(result.pieces);
  return { widthMm: layout.widthMm, heightMm: layout.heightMm, pieces: layout.placements.map(scenePiece) };
}

/**
 * The body lines of a piece as guides across its box; a line that is an edge is already drawn.
 *
 * @param piece - The piece.
 * @param box - Its placement, for the width of a level line.
 * @returns The lines with their start, where the name is written.
 */
function bodyLineGuides(piece: Piece, box: PiecePlacement): LoneScenePiece["bodyLines"] {
  return piece.bodyLines.flatMap((line) => {
    if (line.kind === "edge") return [];
    const points =
      line.kind === "polyline"
        ? line.points
        : [pt(box.cell.x, line.atMm), pt(box.cell.x + box.size.widthMm, line.atMm)];
    const d = `M ${points.map(fmtPoint).join(" L ")}`;
    return [{ id: line.id, measurement: line.measurement, d, at: points[0]! }];
  });
}

/**
 * One piece drawn alone, in its own coordinates: the editor places and turns it itself, and asks again for this piece
 * only while a node moves (issue #550).
 *
 * @param piece - A finished piece.
 * @returns The same data as in a scene, with the body lines, the area and the middle of each edge.
 */
export function buildScenePiece(piece: Piece): LoneScenePiece {
  const middles = piece.edges.map(
    (edge) => [edge.id, pointAlong(edgeSegments(piece, edge.id), (total) => total / 2)] as const,
  );
  const placement = ownPlacement(piece);
  return {
    ...scenePiece(placement),
    bodyLines: bodyLineGuides(piece, placement),
    areaMm2: Math.abs(signedArea(samplePath(piece.cutPath))),
    edgeMiddles: Object.fromEntries(middles),
  };
}
