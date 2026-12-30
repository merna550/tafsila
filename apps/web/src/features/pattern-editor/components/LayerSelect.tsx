"use client";
/** The layer a piece or a line lies on (FR-EDIT-06). */
import type { EditorCommand, PathTarget } from "@tafsila/pattern-document";
import type { DocumentLayer, PatternDocument } from "@tafsila/schemas";
import { FormField, Select } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";

/** Names of the layers every document starts with; they are not in the language of the page. */
const FIRST_NAMES: ReadonlySet<string> = new Set(["pieces", "construction"]);

/**
 * Gives the name of a layer to show: the word of the page language for the first two layers until they are renamed.
 *
 * @returns A function from the layer to its name.
 */
export function useLayerName(): (layer: DocumentLayer) => string {
  const t = useTranslations("patternEditor.layers.names");
  return ({ name, kind }) => (kind !== "reference" && FIRST_NAMES.has(name.toLowerCase()) ? t(kind) : name);
}

/** Props of {@link LayerSelect}. */
interface LayerSelectProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** The piece or line. */
  readonly target: PathTarget;
  /** The layer it is on. */
  readonly layerId: string;
  /** Runs an edit. */
  readonly run: (command: EditorCommand) => void;
}

/**
 * Renders the choice among the layers of the same kind.
 *
 * @param props - The document and what lies on the layer.
 * @returns The field.
 */
export function LayerSelect({ doc, target, layerId, run }: Readonly<LayerSelectProps>): ReactElement {
  const t = useTranslations("patternEditor.properties");
  const dir = DIRECTION[useLocale() as AppLocale];
  const nameOf = useLayerName();
  const kind = doc.layers.find((layer) => layer.id === layerId)?.kind;
  const options = doc.layers
    .filter((layer) => layer.kind === kind)
    .map((layer) => ({ value: layer.id, label: nameOf(layer) }));
  return (
    <FormField label={t("layer")}>
      {(control) => (
        <Select
          {...control}
          dir={dir}
          options={options}
          value={layerId}
          onValueChange={(next) => run({ type: "set-layer", payload: { ...target, layerId: next } })}
        />
      )}
    </FormField>
  );
}
