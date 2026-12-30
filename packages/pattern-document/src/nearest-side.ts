/** The place on an outline closest to a point: where a double click inserts a node. */
import { distance, lerp, subdivideCubic } from "@tafsila/engine/subdivide";
import type { Point, Segment } from "@tafsila/schemas";
import type { NodeInsertion, NodePath, PathShape } from "./node-edits";
import { nodesToOpenPath, nodesToPath } from "./outline";

/** Points tried along each side: 1 mm apart on a side of 6 cm, and the search then narrows around the best one. */
const SAMPLES = 60;
/** Halvings of the step after the first search: below 0.01 mm on a side of 1 m. */
const REFINEMENTS = 12;

/** A place on the outline. */
export interface SidePlace extends Omit<NodeInsertion, "newId"> {
  /** Distance from the asked point, in mm. */
  readonly distanceMm: number;
}

/**
 * A point on a side.
 *
 * @param side - The side.
 * @param t - From 0 to 1.
 * @returns The point.
 */
function pointOn(side: Segment, t: number): Point {
  return side.kind === "line" ? lerp(side.from, side.to, t) : subdivideCubic(side, t).mid;
}

/** A place on one side and how far it is. */
interface Probe {
  /** From 0 to 1. */
  readonly t: number;
  /** Distance in mm. */
  readonly mm: number;
}

/**
 * The nearer of two places.
 *
 * @param a - Kept on a tie.
 * @param b - The other one.
 * @returns One of them.
 */
function nearer(a: Probe, b: Probe): Probe {
  return b.mm < a.mm ? b : a;
}

/**
 * The closest place on one side.
 *
 * @param side - The side.
 * @param at - The point.
 * @returns The place and its distance.
 */
function closestOn(side: Segment, at: Point): Probe {
  /**
   * Distance of a place from the point.
   *
   * @param t - The place; kept on the side.
   * @returns The place with its distance.
   */
  const probe = (t: number): Probe => {
    const inside = Math.min(1, Math.max(0, t));
    return { t: inside, mm: distance(pointOn(side, inside), at) };
  };
  let best = probe(0);
  for (let i = 1; i <= SAMPLES; i += 1) best = nearer(best, probe(i / SAMPLES));
  for (let step = 1 / SAMPLES, i = 0; i < REFINEMENTS; i += 1) {
    step /= 2;
    best = nearer(nearer(best, probe(best.t - step)), probe(best.t + step));
  }
  return best;
}

/**
 * The closest place on the outline of a piece or on an open line.
 *
 * @param path - The piece or line.
 * @param at - The point, in the coordinates of its nodes.
 * @param shape - Whether the last node joins the first one.
 * @returns The side, the place on it and the distance.
 */
export function nearestSide({ nodes }: NodePath, at: Point, shape: PathShape = "closed"): SidePlace {
  const sides = shape === "closed" ? nodesToPath(nodes) : nodesToOpenPath(nodes);
  const places = sides.map((side, i) => ({ ...closestOn(side, at), afterNodeId: nodes[i]!.id }));
  const [{ mm, ...place }] = places.toSorted((a, b) => a.mm - b.mm) as [(typeof places)[number]];
  return { ...place, distanceMm: mm };
}

/** Steps used to measure a curved side: within 0.01 mm on the longest armhole. */
const LENGTH_STEPS = 64;

/**
 * Length of a side, exact enough to read while a node moves; exports use the engine's own length.
 *
 * @param side - The side.
 * @returns The length in mm.
 */
export function sideLengthMm(side: Segment): number {
  if (side.kind === "line") return distance(side.from, side.to);
  let total = 0;
  let last = side.from;
  for (let i = 1; i <= LENGTH_STEPS; i += 1) {
    const next = pointOn(side, i / LENGTH_STEPS);
    total += distance(last, next);
    last = next;
  }
  return total;
}
