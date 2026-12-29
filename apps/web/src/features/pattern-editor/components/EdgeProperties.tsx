"use client";
/** The chosen line: what it is, its length and its seam allowance (FR-EDIT-01). */
import type { LoneScenePiece } from "@tafsila/engine/viewer";
import type { EditorCommand } from "@tafsila/pattern-document";
import type { DocumentPiece, PatternDocument } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { cmText } from "../model/cm-text";
import { CmField } from "./CmField";
import { PropertyGroup, PropertyRow } from "./PropertyRow";

/** Widest allowance that can be typed, in mm. */
const MAX_ALLOWANCE_MM = 150;

/** Props of {@link EdgeProperties}. */
interface EdgePropertiesProps {
  /** The document, for its allowance settings. */
  readonly doc: PatternDocument;
  /** The chosen piece. */
  readonly piece: DocumentPiece;
  /** Its finished drawing, for the length. */
  readonly drawing: LoneScenePiece;
  /** The chosen edge. */
  readonly edgeId: string | undefined;
  /** Runs an edit. */
  readonly run: (command: EditorCommand) => void;
}

/**
 * Renders the group; without an edge it says how to choose one.
 *
 * @param props - The piece and the edge.
 * @returns The group.
 */
export function EdgeProperties({
  doc,
  piece,
  drawing,
  edgeId,
  run,
}: Readonly<EdgePropertiesProps>): ReactElement {
  const t = useTranslations("patternEditor.properties");
  const kinds = useTranslations("patternEditor.edgeKinds");
  const edge = piece.edges.find((e) => e.id === edgeId);
  if (!edge)
    return (
      <PropertyGroup title={t("edge")}>
        <p className="text-sm text-muted">{t("edgeHint")}</p>
      </PropertyGroup>
    );
  const kind = edge.kind ?? "other";
  const lengthMm = drawing.edges.find((e) => e.id === edge.id)?.lengthMm;
  return (
    <PropertyGroup title={t("edge")} detail={kinds(kind)}>
      {lengthMm === undefined ? null : (
        <PropertyRow label={t("length")} value={t("cm", { value: cmText(lengthMm) })} />
      )}
      {kind === "fold" ? (
        <p className="text-sm text-muted">{t("allowanceFold")}</p>
      ) : (
        <CmField
          key={edge.id}
          label={t("allowance")}
          mm={edge.seamAllowanceMm ?? doc.settings.seamAllowanceMm[kind]}
          invalidText={t("notNumber")}
          range={{
            min: 0,
            max: MAX_ALLOWANCE_MM,
            text: t("outOfRange", { max: cmText(MAX_ALLOWANCE_MM) }),
          }}
          onChange={(mm) =>
            run({ type: "set-edge-allowance", payload: { pieceId: piece.id, edgeId: edge.id, mm } })
          }
          testId="edge-allowance"
        />
      )}
    </PropertyGroup>
  );
}
