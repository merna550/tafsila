"use client";
/** Hook behind the "pattern with these measurements" dialog: the choices, the preview input and the submit (issue #506). */
import type { EaseProfile, EdgeKind } from "@tafsila/schemas";
import { useMemo, useState } from "react";
import { useClient, useClientMeasurementSets } from "@/features/clients";
import { useDesign } from "@/features/design-picker";
import { defaultPatternOptions, fromVersion, type PatternOptionsValue } from "@/features/pattern-options";
import { buildPreviewInput, patternHref, usePageStore } from "@/features/pattern-page";
import { useRouter } from "@/shared/i18n";
import { usePatternPreview, type PreviewState } from "@/shared/pattern-preview";
import {
  NO_CHOICES,
  chooseDesign,
  chooseEase,
  chooseSeam,
  effectiveOptions,
  generateRequest,
  resetSeam,
  type GenerateChoices,
} from "../model/generate-form";

/** What the dialog shows and does. */
export interface GenerateForm {
  /** The chosen design, or null. */
  readonly designId: string | null;
  /** The ease and seam allowances shown: the design's, with her changes on top. */
  readonly options: PatternOptionsValue;
  /** The client's name, for the title. */
  readonly clientName: string | undefined;
  /** True while the chosen design's saved version loads. */
  readonly detailLoading: boolean;
  /** True when the chosen design's details could not be loaded. */
  readonly detailFailed: boolean;
  /** The quick preview of the chosen design with this set. */
  readonly preview: PreviewState;
  /** Whether "generate and open" may be pressed. */
  readonly canSubmit: boolean;
  /** Chooses a design. */
  readonly pickDesign: (id: string) => void;
  /** Sets the ease. */
  readonly setEase: (ease: EaseProfile) => void;
  /** Sets one seam allowance. */
  readonly setSeam: (kind: EdgeKind, mm: number) => void;
  /** Puts the seam allowances back to the defaults. */
  readonly resetAllSeam: () => void;
  /** Opens the pattern page for this client and this set. */
  readonly submit: () => void;
}

/**
 * Holds the dialog's choices. Nothing is written: submitting only navigates.
 *
 * @param clientId - The client.
 * @param setId - The measurement set the action sits in.
 * @returns The form state and handlers.
 */
export function useGenerateForm(clientId: string, setId: string): GenerateForm {
  const router = useRouter();
  const [choices, setChoices] = useState<GenerateChoices>(NO_CHOICES);
  const client = useClient(clientId);
  const sets = useClientMeasurementSets(clientId);
  const set = sets.data?.items.find((item) => item.id === setId);
  const detail = useDesign(choices.designId);
  const version = detail.data?.currentVersion ?? null;
  const options = useMemo(
    () => effectiveOptions(version === null ? defaultPatternOptions() : fromVersion(version), choices),
    [version, choices],
  );
  const input = useMemo(
    () =>
      choices.designId === null || version === null
        ? null
        : buildPreviewInput({ spec: version.spec, options, set, clientName: client.data?.name }),
    [choices.designId, version, options, set, client.data?.name],
  );
  const preview = usePatternPreview(input);
  const canSubmit = choices.designId !== null && version !== null;
  return {
    designId: choices.designId,
    options,
    clientName: client.data?.name,
    detailLoading: choices.designId !== null && detail.isPending,
    detailFailed: detail.isError,
    preview,
    canSubmit,
    pickDesign: (id) => setChoices((c) => chooseDesign(c, id)),
    setEase: (ease) => setChoices((c) => chooseEase(c, ease)),
    setSeam: (kind, mm) => setChoices((c) => chooseSeam(c, kind, mm)),
    resetAllSeam: () => setChoices(resetSeam),
    submit: () => {
      if (choices.designId === null || !canSubmit) return;
      usePageStore.getState().clearRequest();
      router.push(patternHref(choices.designId, generateRequest(clientId, setId, options)));
    },
  };
}
