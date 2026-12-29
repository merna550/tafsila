"use client";
/** The end panel: the chosen piece, edge and node, with the numbers that can be typed (FR-EDIT-01, FR-EDIT-03). */
import type { LoneScenePiece } from "@tafsila/engine/viewer";
import type { EditorCommand } from "@tafsila/pattern-document";
import type { DocumentPiece, PatternDocument } from "@tafsila/schemas";
import { Tabs } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import type { Selection } from "../model/types";
import { cmText } from "../model/cm-text";
import { EdgeProperties } from "./EdgeProperties";
import { NodeProperties } from "./NodeProperties";
import { SoonText } from "./PieceBrowser";
import { PropertyGroup, PropertyRow } from "./PropertyRow";

/** Square millimetres in a square centimetre. */
const MM2_PER_CM2 = 100;

/** Props of {@link PropertiesPanel}. */
interface PropertiesPanelProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** What is chosen. */
  readonly selection: Selection | null;
  /** The finished drawing of the chosen piece. */
  readonly drawing: LoneScenePiece | undefined;
  /** Runs an edit. */
  readonly run: (command: EditorCommand) => void;
}

/**
 * What the chosen piece is; none of it can be changed yet.
 *
 * @param props - Component props.
 * @param props.piece - The piece.
 * @param props.drawing - Its finished drawing.
 * @returns The group.
 */
function PieceProperties({
  piece,
  drawing,
}: Readonly<{ piece: DocumentPiece; drawing: LoneScenePiece }>): ReactElement {
  const t = useTranslations("patternEditor.properties");
  const locale = useLocale() as AppLocale;
  const { widthMm, heightMm } = drawing.bboxMm;
  const size = t("sizeValue", { width: cmText(widthMm), height: cmText(heightMm) });
  const area = t("areaValue", { value: Math.round(drawing.areaMm2 / MM2_PER_CM2) });
  return (
    <PropertyGroup title={t("piece")}>
      <PropertyRow label={t("name")} value={piece.name[locale]} />
      <PropertyRow label={t("count")} value={String(piece.cut.quantity)} />
      <PropertyRow label={t("fold")} value={t(piece.cut.onFold ? "yes" : "no")} />
      <PropertyRow label={t("size")} value={size} />
      <PropertyRow label={t("area")} value={area} />
      <PropertyRow label={t("notches")} value={String(piece.notches.length)} />
      <PropertyRow label={t("darts")} value={String(piece.darts.length)} />
    </PropertyGroup>
  );
}

/**
 * The properties of what is chosen.
 *
 * @param props - The document and what is chosen.
 * @returns The groups, or a line that asks for a piece.
 */
function SelectionProperties({ doc, selection, drawing, run }: Readonly<PropertiesPanelProps>): ReactElement {
  const t = useTranslations("patternEditor.properties");
  const piece = doc.pieces.find((p) => p.id === selection?.pieceId);
  if (!piece || !drawing || !selection) return <SoonText text={t("empty")} />;
  return (
    <div className="flex flex-col gap-4">
      <PieceProperties piece={piece} drawing={drawing} />
      <EdgeProperties doc={doc} piece={piece} drawing={drawing} edgeId={selection.edgeId} run={run} />
      <NodeProperties key={selection.nodeId} piece={piece} nodeId={selection.nodeId} run={run} />
    </div>
  );
}

/**
 * Renders the panel. Fabric and grading only say that they are coming.
 *
 * @param props - The document and what is chosen.
 * @returns The panel; hidden on narrow screens.
 */
export function PropertiesPanel(props: Readonly<PropertiesPanelProps>): ReactElement {
  const t = useTranslations("patternEditor.properties");
  const dir = DIRECTION[useLocale() as AppLocale];
  return (
    <aside
      data-testid="editor-properties"
      className="hidden w-72 shrink-0 flex-col overflow-y-auto border-s border-line bg-surface lg:flex xl:w-80"
    >
      <Tabs
        label={t("tabs")}
        dir={dir}
        items={[
          { value: "properties", label: t("properties"), content: <SelectionProperties {...props} /> },
          { value: "fabric", label: t("fabric"), content: <SoonText text={t("fabricSoon")} /> },
          { value: "grading", label: t("grading"), content: <SoonText text={t("gradingSoon")} /> },
        ]}
      />
    </aside>
  );
}
