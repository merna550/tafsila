"use client";
/** The pattern editor screen: opens the stored drawing of a saved version and lets the user edit it by hand (issues #550, #575). */
import type { PatternVersionDetail } from "@tafsila/schemas";
import { Spinner } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, type ReactElement } from "react";
import type { OpenedPatternDocument } from "@/entities/pattern-document";
import { useClient } from "@/features/clients";
import { useMeasurementSet } from "@/features/measurements";
import { exportSourceOf } from "@/features/pattern-export";
import { ApiErrorView, routeError } from "@/shared/error-display";
import type { AppLocale } from "@/shared/i18n";
import { useEditorWorker, type EditorClient } from "@/shared/pattern-editor";
import { EditorWorkspace } from "./EditorWorkspace";
import { useDrawingWorker } from "./hooks/use-drawing-worker";
import { useEditorStore } from "./hooks/use-editor-store";
import { useEditorTheme } from "./hooks/use-editor-theme";
import { useDocumentStorage } from "./hooks/use-document-storage";
import { useOpenDocument } from "./hooks/use-open-document";
import { isDrawnByOtherEngine } from "./model/editor-state";
import { variableRows } from "./model/variables";

/** Props of {@link PatternEditorScreen}. */
interface PatternEditorScreenProps {
  /** Design id from the URL. */
  readonly designId: string;
  /** Version id from the URL. */
  readonly versionId: string;
}

/**
 * Renders the screen in its own full-height frame and theme.
 *
 * @param props - The design and the version.
 * @returns The screen.
 */
export function PatternEditorScreen({
  designId,
  versionId,
}: Readonly<PatternEditorScreenProps>): ReactElement {
  const t = useTranslations("patternEditor");
  const locale = useLocale() as AppLocale;
  const look = useEditorTheme();
  const run = useEditorWorker();
  const { detail, stored, title, isPending, error, retry } = useOpenDocument(designId, versionId, run);
  useDrawingWorker(run);
  return (
    <div
      data-brand="workshop"
      data-editor-theme={look[0]}
      data-testid="pattern-editor"
      className="flex h-dvh flex-col overflow-hidden"
    >
      {isPending ? (
        <div role="status" className="m-auto flex items-center gap-3 text-base">
          <Spinner label={t("loading")} />
          <span aria-hidden="true">{t("loading")}</span>
        </div>
      ) : null}
      {error ? (
        <div className="m-auto max-w-xl p-4">
          <ApiErrorView route={routeError(error, "load", locale)} onRetry={retry} />
        </div>
      ) : null}
      {!isPending && !error && detail && stored && title !== undefined ? (
        <OpenEditor
          key={stored.id}
          detail={detail}
          stored={stored}
          run={run}
          title={title}
          backHref={`/designs/${designId}/versions/${versionId}`}
          look={look}
        />
      ) : null}
    </div>
  );
}

/** Props of {@link OpenEditor}. */
interface OpenEditorProps {
  /** The saved version. */
  readonly detail: PatternVersionDetail;
  /** The stored drawing as it was opened. */
  readonly stored: OpenedPatternDocument;
  /** Sends a request to the worker. */
  readonly run: EditorClient["run"];
  /** The design title. */
  readonly title: string;
  /** Where leaving goes. */
  readonly backHref: string;
  /** The look, and what changes it. */
  readonly look: ReturnType<typeof useEditorTheme>;
}

/**
 * Joins the open document with its storage and what an export prints: the title, the version and the client's name.
 *
 * @param props - The version, its stored drawing, the title and the look.
 * @returns The workspace, or nothing before the document is open.
 */
function OpenEditor({
  detail: { version },
  stored,
  run,
  title,
  backHref,
  look,
}: Readonly<OpenEditorProps>): ReactElement | null {
  const storage = useDocumentStorage(stored, run);
  const doc = useEditorStore((state) => state.history?.present);
  const set = useMeasurementSet(version.measurementSetId ?? undefined);
  const client = useClient(set.data?.clientId ?? null);
  const clientLabel = client.data?.name ?? "";
  const source = useMemo(
    () => exportSourceOf({ version, title, clientLabel }),
    [version, title, clientLabel],
  );
  const variables = useMemo(() => variableRows(version.measurements), [version]);
  if (!doc) return null;
  return (
    <EditorWorkspace
      doc={doc}
      source={source}
      isEngineOther={isDrawnByOtherEngine(doc, version.engineVersion)}
      storage={storage}
      variables={variables}
      backHref={backHref}
      look={look}
    />
  );
}
