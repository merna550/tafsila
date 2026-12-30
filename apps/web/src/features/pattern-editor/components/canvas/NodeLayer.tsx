"use client";
/** The nodes and handles of the chosen piece or line, in screen pixels so they stay the same size at any zoom (issue #550). */
import { pieceToCanvas } from "@tafsila/pattern-document";
import type { DocumentNode } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { Viewport } from "@/shared/viewport";
import { cmText } from "../../model/cm-text";
import { toScreen } from "../../model/hit-test";
import type { NodeHolder } from "../../model/node-holder";

/** Side of a corner node, in pixels. */
const NODE_PX = 9;
/** Radius of a handle, in pixels. */
const HANDLE_RADIUS_PX = 4;

/** Signs are larger under a finger, as on the phone board. */
const TOUCH_CLASSES = "pointer-coarse:scale-150";

/** Props of {@link NodeLayer}. */
interface NodeLayerProps {
  /** The chosen piece or line as it is now. */
  readonly holder: NodeHolder;
  /** The chosen node. */
  readonly nodeId: string | undefined;
  /** The view. */
  readonly viewport: Viewport;
  /** Whether the nodes can be reached and moved; else they are only shown. */
  readonly isActive: boolean;
  /** Called when a node gets the keyboard focus. */
  readonly onFocusNode: (nodeId: string) => void;
}

/**
 * The two handles of a node, each with the line to it.
 *
 * @param props - Component props.
 * @param props.placement - Where the piece or line lies.
 * @param props.node - The node.
 * @param props.viewport - The view.
 * @returns The handles that exist.
 */
function HandleLayer({
  placement,
  node,
  viewport,
}: Readonly<Pick<NodeHolder, "placement"> & { node: DocumentNode; viewport: Viewport }>): ReactElement {
  const from = toScreen(viewport, pieceToCanvas(placement, node.at));
  return (
    <g className="stroke-primary">
      {(["in", "out"] as const).map((side) => {
        const place = node[side];
        if (!place) return null;
        const to = toScreen(viewport, pieceToCanvas(placement, place));
        return (
          <g key={side} data-handle={side}>
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} strokeWidth={1.2} />
            <g transform={`translate(${to.x} ${to.y})`}>
              <circle r={HANDLE_RADIUS_PX} strokeWidth={1.6} className={`fill-surface ${TOUCH_CLASSES}`} />
            </g>
          </g>
        );
      })}
    </g>
  );
}

/**
 * The sign of one node: a square for a corner, a circle for a smooth node, filled when chosen.
 *
 * @param props - Component props.
 * @param props.isRound - Whether the curve runs through without a corner.
 * @param props.isSelected - Whether it is chosen.
 * @returns The sign around 0, 0.
 */
function NodeSign({
  isRound,
  isSelected,
}: Readonly<{ isRound: boolean; isSelected: boolean }>): ReactElement {
  const colour = `${TOUCH_CLASSES} ${isSelected ? "fill-primary stroke-primary" : "fill-surface stroke-draw-cut"}`;
  return isRound ? (
    <circle r={NODE_PX / 2} strokeWidth={1.6} className={colour} />
  ) : (
    <rect
      x={-NODE_PX / 2}
      y={-NODE_PX / 2}
      width={NODE_PX}
      height={NODE_PX}
      strokeWidth={1.6}
      className={colour}
    />
  );
}

/**
 * Draws the signs. With the node tool each node is a button for the keyboard and screen readers; the pointer works by
 * distance on the canvas instead, so small signs have a large target.
 *
 * @param props - The piece, the view and what is chosen.
 * @returns The layer.
 */
export function NodeLayer({
  holder: { nodes, placement },
  nodeId,
  viewport,
  isActive,
  onFocusNode,
}: Readonly<NodeLayerProps>): ReactElement {
  const t = useTranslations("patternEditor.canvas");
  const selected = nodes.find((node) => node.id === nodeId);
  return (
    <g data-testid="editor-nodes">
      {selected ? <HandleLayer placement={placement} node={selected} viewport={viewport} /> : null}
      {nodes.map((node, i) => {
        const place = pieceToCanvas(placement, node.at);
        const { x, y } = toScreen(viewport, place);
        const sign = <NodeSign isRound={node.type !== "corner"} isSelected={node.id === nodeId} />;
        const shared = { transform: `translate(${x} ${y})`, "data-node-id": node.id };
        if (!isActive)
          return (
            <g key={node.id} {...shared} className="opacity-60">
              {sign}
            </g>
          );
        return (
          <g
            key={node.id}
            {...shared}
            role="button"
            tabIndex={0}
            aria-pressed={node.id === nodeId}
            aria-label={t("node", {
              index: i + 1,
              total: nodes.length,
              x: cmText(place.x),
              y: cmText(place.y),
            })}
            onFocus={() => onFocusNode(node.id)}
            className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {sign}
          </g>
        );
      })}
    </g>
  );
}
