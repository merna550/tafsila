"use client";
/** The chosen node: corner or smooth, and its place on the canvas (FR-EDIT-01). */
import { canvasToPiece, pieceToCanvas, type EditorCommand } from "@tafsila/pattern-document";
import { SegmentedControl } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { NodeHolder } from "../model/node-holder";
import { CmField } from "./CmField";
import { PropertyGroup } from "./PropertyRow";

/** Props of {@link NodeProperties}. */
interface NodePropertiesProps {
  /** The chosen piece or line. */
  readonly holder: NodeHolder;
  /** The chosen node. */
  readonly nodeId: string | undefined;
  /** Runs an edit. */
  readonly run: (command: EditorCommand) => void;
}

/**
 * Renders the group; without a node it says how to choose one. The place is read against the rulers, so it is on the
 * canvas and not in the piece.
 *
 * @param props - The piece or line and the node.
 * @returns The group.
 */
export function NodeProperties({ holder, nodeId, run }: Readonly<NodePropertiesProps>): ReactElement {
  const t = useTranslations("patternEditor.properties");
  const node = holder.nodes.find((n) => n.id === nodeId);
  if (!node)
    return (
      <PropertyGroup title={t("node")}>
        <p className="text-sm text-muted">{t("nodeHint")}</p>
      </PropertyGroup>
    );
  const target = { ...holder.target, nodeId: node.id };
  const place = pieceToCanvas(holder.placement, node.at);
  const canBeSmooth = node.in !== undefined && node.out !== undefined;
  /**
   * Moves the node along one axis.
   *
   * @param axis - Which one.
   * @returns The change handler of its field.
   */
  const moveTo =
    (axis: "x" | "y") =>
    (mm: number): void =>
      run({
        type: "move-node",
        payload: { ...target, to: canvasToPiece(holder.placement, { ...place, [axis]: mm }) },
      });
  return (
    <PropertyGroup title={t("node")}>
      <SegmentedControl
        label={t("nodeType")}
        value={node.type === "corner" ? "corner" : "smooth"}
        onChange={(nodeType) => run({ type: "set-node-type", payload: { ...target, nodeType } })}
        options={[
          { value: "corner", label: t("corner") },
          { value: "smooth", label: t("smooth"), disabled: !canBeSmooth },
        ]}
      />
      {canBeSmooth ? null : <p className="text-sm text-muted">{t("smoothOff")}</p>}
      <div className="grid grid-cols-2 gap-3">
        <CmField
          label={t("x")}
          mm={place.x}
          invalidText={t("notNumber")}
          onChange={moveTo("x")}
          testId="node-x"
        />
        <CmField
          label={t("y")}
          mm={place.y}
          invalidText={t("notNumber")}
          onChange={moveTo("y")}
          testId="node-y"
        />
      </div>
    </PropertyGroup>
  );
}
