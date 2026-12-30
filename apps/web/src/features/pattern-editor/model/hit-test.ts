/** What a press on the canvas means, by distance on the screen: small signs stay easy to hit with a finger. */
import { pieceToCanvas } from "@tafsila/pattern-document";
import type { DocumentNode, Point } from "@tafsila/schemas";
import type { PxPoint, Viewport } from "@/shared/viewport";
import type { NodeHolder } from "./node-holder";

/** Radius around a node that counts as on it with a finger: a target of 44 px. */
const TOUCH_RADIUS_PX = 22;
/** The same with a mouse or a pen: a target of 20 px. */
const FINE_RADIUS_PX = 10;

/** A sign of the node tool. */
export type NodePart = "node" | "in" | "out";

/** What was hit. */
export interface NodeHit {
  /** The node. */
  readonly node: DocumentNode;
  /** The node itself or one of its handles. */
  readonly part: NodePart;
}

/**
 * How close a press must be.
 *
 * @param pointerType - `touch`, `mouse` or `pen`.
 * @returns The radius in pixels.
 */
export function hitRadiusPx(pointerType: string): number {
  return pointerType === "touch" ? TOUCH_RADIUS_PX : FINE_RADIUS_PX;
}

/**
 * A place on the canvas in container pixels.
 *
 * @param vp - The view.
 * @param p - The place in mm.
 * @returns The place in pixels.
 */
export function toScreen(vp: Viewport, p: Point): PxPoint {
  return { x: p.x * vp.zoom + vp.tx, y: p.y * vp.zoom + vp.ty };
}

/**
 * A place in container pixels on the canvas.
 *
 * @param vp - The view.
 * @param p - The place in pixels.
 * @returns The place in mm.
 */
export function toCanvas(vp: Viewport, p: PxPoint): Point {
  return { x: (p.x - vp.tx) / vp.zoom, y: (p.y - vp.ty) / vp.zoom };
}

/**
 * The nearest node, or handle of the selected node. A handle wins over a node at the same distance, because it is
 * drawn above it.
 *
 * @param holder - The selected piece or line.
 * @param selectedId - The selected node, whose handles are on screen.
 * @param vp - The view.
 * @param press - The place and what pressed there.
 * @param press.at - The place in pixels.
 * @param press.pointerType - `touch`, `mouse` or `pen`.
 * @returns What was hit, or null.
 */
export function hitNode(
  holder: Pick<NodeHolder, "nodes" | "placement">,
  selectedId: string | undefined,
  vp: Viewport,
  press: { readonly at: PxPoint; readonly pointerType: string },
): NodeHit | null {
  let best: NodeHit | null = null;
  let bestPx = hitRadiusPx(press.pointerType);
  /**
   * Takes a sign when it is nearer than the best so far.
   *
   * @param node - The node.
   * @param part - Which sign.
   */
  function consider(node: DocumentNode, part: NodePart): void {
    const place = part === "node" ? node.at : node[part];
    if (!place) return;
    const { x, y } = toScreen(vp, pieceToCanvas(holder.placement, place));
    const px = Math.hypot(x - press.at.x, y - press.at.y);
    if (px > bestPx || (px === bestPx && best !== null && part === "node")) return;
    best = { node, part };
    bestPx = px;
  }
  for (const node of holder.nodes) {
    consider(node, "node");
    if (node.id === selectedId) for (const side of ["in", "out"] as const) consider(node, side);
  }
  return best;
}
