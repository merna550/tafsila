"use client";
/** The end panel, or a sheet on a phone: the chosen piece, edge and node, with the numbers that can be typed (FR-EDIT-01, FR-EDIT-03). */
import type { LoneScenePiece } from "@tafsila/engine/viewer";
import type { EditorCommand } from "@tafsila/pattern-document";
import type { DocumentGuide, DocumentLine, DocumentPiece, PatternDocument, Point } from "@tafsila/schemas";
import { Tabs } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { lineLengthMm } from "../model/live-lengths";
import { holderOf } from "../model/node-holder";
import type { Sketch } from "../model/sketch";
import type { Selection } from "../model/types";
import { cmText } from "../model/cm-text";
import { CmField } from "./CmField";
import { EdgeProperties } from "./EdgeProperties";
import { LayerSelect } from "./LayerSelect";
import { NextPointFields } from "./NextPointFields";
import { NodeProperties } from "./NodeProperties";
import { PieceInfoFields } from "./PieceInfoFields";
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
  /** What is being drawn. */
  readonly sketch: Sketch | null;
  /** Sets the next point of it. */
  readonly onAddPoint: (at: Point) => void;
  /** Runs an edit. */
  readonly run: (command: EditorCommand) => void;
}

/**
 * What the chosen piece is: its name, count, angle and layer can be changed, the rest is read from the drawing.
 *
 * @param props - The document, the piece and its finished drawing, which a new piece does not have at first.
 * @returns The group.
 */
function PieceProperties({
  doc,
  piece,
  drawing,
  run,
}: Readonly<Pick<PropertiesPanelProps, "doc" | "drawing" | "run"> & { piece: DocumentPiece }>): ReactElement {
  const t = useTranslations("patternEditor.properties");
  return (
    <PropertyGroup title={t("piece")}>
      <PieceInfoFields key={piece.id} doc={doc} piece={piece} run={run} />
      <PropertyRow label={t("fold")} value={t(piece.cut.onFold ? "yes" : "no")} />
      {drawing ? (
        <>
          <PropertyRow
            label={t("size")}
            value={t("sizeValue", {
              width: cmText(drawing.bboxMm.widthMm),
              height: cmText(drawing.bboxMm.heightMm),
            })}
          />
          <PropertyRow
            label={t("area")}
            value={t("areaValue", { value: Math.round(drawing.areaMm2 / MM2_PER_CM2) })}
          />
        </>
      ) : null}
      <PropertyRow label={t("notches")} value={String(piece.notches.length)} />
      <PropertyRow label={t("darts")} value={String(piece.darts.length)} />
    </PropertyGroup>
  );
}

/**
 * What the chosen line is: its length and its layer.
 *
 * @param props - The document, the line and what runs an edit.
 * @returns The group.
 */
function LineProperties({
  doc,
  line,
  run,
}: Readonly<Pick<PropertiesPanelProps, "doc" | "run"> & { line: DocumentLine }>): ReactElement {
  const t = useTranslations("patternEditor.properties");
  const lengthMm = lineLengthMm(line.nodes);
  return (
    <PropertyGroup title={t(line.pieceId === undefined ? "constructionLine" : "internalLine")}>
      <PropertyRow label={t("length")} value={t("cm", { value: cmText(lengthMm) })} />
      <LayerSelect doc={doc} target={{ lineId: line.id }} layerId={line.layerId} run={run} />
    </PropertyGroup>
  );
}

/**
 * The place of the chosen guide.
 *
 * @param props - The guide and what runs an edit.
 * @returns The group.
 */
function GuideProperties({
  guide,
  run,
}: Readonly<Pick<PropertiesPanelProps, "run"> & { guide: DocumentGuide }>): ReactElement {
  const t = useTranslations("patternEditor.guides");
  const labels = useTranslations("patternEditor.properties");
  return (
    <PropertyGroup title={t("title")} detail={t(guide.axis === "x" ? "uprightShort" : "levelShort")}>
      <CmField
        key={guide.id}
        label={t("place")}
        mm={guide.atMm}
        invalidText={labels("notNumber")}
        onChange={(atMm) => run({ type: "move-guide", payload: { guideId: guide.id, atMm } })}
        testId="guide-mm"
      />
      <p className="text-sm text-muted">{t("hint")}</p>
    </PropertyGroup>
  );
}

/**
 * The properties of what is chosen.
 *
 * @param props - The document and what is chosen.
 * @returns The groups, or null when nothing is chosen.
 */
function SelectionProperties({
  doc,
  selection,
  drawing,
  run,
}: Readonly<Omit<PropertiesPanelProps, "sketch" | "onAddPoint">>): ReactElement | null {
  const guide = doc.guides.find((g) => g.id === selection?.guideId);
  if (guide) return <GuideProperties guide={guide} run={run} />;
  const holder = holderOf(doc, selection);
  if (!holder || !selection) return null;
  const nodes = <NodeProperties key={selection.nodeId} holder={holder} nodeId={selection.nodeId} run={run} />;
  const line = doc.lines.find((l) => l.id === selection.lineId);
  if (line)
    return (
      <>
        <LineProperties doc={doc} line={line} run={run} />
        {nodes}
      </>
    );
  const piece = doc.pieces.find((p) => p.id === selection.pieceId)!;
  return (
    <>
      <PieceProperties doc={doc} piece={piece} drawing={drawing} run={run} />
      {drawing ? (
        <EdgeProperties doc={doc} piece={piece} drawing={drawing} edgeId={selection.edgeId} run={run} />
      ) : null}
      {nodes}
    </>
  );
}

/**
 * The first tab: the next point while something is drawn, then what is chosen.
 *
 * @param props - The document, what is chosen and what is drawn.
 * @returns The groups, or a line that asks for a piece.
 */
function PropertiesTab({ sketch, onAddPoint, ...chosen }: Readonly<PropertiesPanelProps>): ReactElement {
  const t = useTranslations("patternEditor.properties");
  if (!sketch && !chosen.selection) return <SoonText text={t("empty")} />;
  return (
    <div className="flex flex-col gap-4">
      {sketch ? <NextPointFields sketch={sketch} onAdd={onAddPoint} /> : null}
      <SelectionProperties {...chosen} />
    </div>
  );
}

/**
 * Renders the panel. Fabric and grading only say that they are coming.
 *
 * @param props - The document and what is chosen.
 * @returns The content of the panel.
 */
export function PropertiesPanel(props: Readonly<PropertiesPanelProps>): ReactElement {
  const t = useTranslations("patternEditor.properties");
  const dir = DIRECTION[useLocale() as AppLocale];
  return (
    <div data-testid="editor-properties">
      <Tabs
        label={t("tabs")}
        dir={dir}
        items={[
          { value: "properties", label: t("properties"), content: <PropertiesTab {...props} /> },
          { value: "fabric", label: t("fabric"), content: <SoonText text={t("fabricSoon")} /> },
          { value: "grading", label: t("grading"), content: <SoonText text={t("gradingSoon")} /> },
        ]}
      />
    </div>
  );
}
