"use client";
/** The pattern editor screens: the drawing of a saved version, or a drawing of its own (issues #550, #575, #551). */
import type { PatternVersionDetail } from "@tafsila/schemas";
import { Spinner } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, type ReactElement, type ReactNode } from "react";
import type { OpenedPatternDocument } from "@/entities/pattern-document";
import { useClient } from "@/features/clients";
import { useMeasurementSet } from "@/features/measurements";
import { exportSourceOf, storedDocumentMeta } from "@/features/pattern-export";
import { ApiErrorView, routeError } from "@/shared/error-display";
import type { AppLocale } from "@/shared/i18n";
import { useEditorWorker, type EditorClient } from "@/shared/pattern-editor";
import { EditorWorkspace } from "./EditorWorkspace";
import { useDrawingWorker } from "./hooks/use-drawing-worker";
import { useEditorStore } from "./hooks/use-editor-store";
import { useEditorTheme } from "./hooks/use-editor-theme";
import { useDocumentStorage } from "./hooks/use-document-storage";
import { useOpenStoredDrawing, useOpenVersionDrawing, type OpeningState } from "./hooks/use-open-document";
import { isDrawnByOtherEngine } from "./model/editor-state";
import { variableRows, type VariableRow } from "./model/variables";

/** Where leaving a drawing without a pattern version goes: the card "from a photo or file" of the start screen. */
const FILE_CARD_HREF = "/designs/new?mode=file";
/** A drawing without a pattern version has no measurements. */
const NO_VARIABLES: readonly VariableRow[] = [];

/** The look, and what changes it. */
type EditorLook = ReturnType<typeof useEditorTheme>;

/** Props of {@link EditorFrame}. */
interface EditorFrameProps {
  /** How the opening goes. */
  readonly opening: OpeningState;
  /** The look in use. */
  readonly look: EditorLook;
  /** The open editor; shown once nothing is pending. */
  readonly children: ReactNode;
}

/**
 * The full-height frame and theme of the editor, with its loading and error states.
 *
 * @param props - The state of the opening, the look and the open editor.
 * @returns The frame.
 */
function EditorFrame({ opening, look, children }: Readonly<EditorFrameProps>): ReactElement {
  const t = useTranslations("patternEditor");
  const locale = useLocale() as AppLocale;
  const { isPending, error, retry } = opening;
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
      {!isPending && !error ? children : null}
    </div>
  );
}

/** Props of {@link PatternEditorScreen}. */
interface PatternEditorScreenProps {
  /** Design id from the URL. */
  readonly designId: string;
  /** Version id from the URL. */
  readonly versionId: string;
}

/**
 * Renders the editor on the drawing of a saved version.
 *
 * @param props - The design and the version.
 * @returns The screen.
 */
export function PatternEditorScreen({
  designId,
  versionId,
}: Readonly<PatternEditorScreenProps>): ReactElement {
  const look = useEditorTheme();
  const run = useEditorWorker();
  const { detail, stored, title, ...opening } = useOpenVersionDrawing(designId, versionId, run);
  useDrawingWorker(run);
  return (
    <EditorFrame opening={opening} look={look}>
      {detail && stored && title !== undefined ? (
        <OpenVersionEditor
          key={stored.id}
          detail={detail}
          stored={stored}
          run={run}
          title={title}
          backHref={`/designs/${designId}/versions/${versionId}`}
          look={look}
        />
      ) : null}
    </EditorFrame>
  );
}

/**
 * Renders the editor on a drawing opened by its own id: imported or drawn, without a design (issue #551).
 *
 * @param props - Component props.
 * @param props.documentId - Document id from the URL.
 * @returns The screen.
 */
export function DrawingEditorScreen({ documentId }: Readonly<{ documentId: string }>): ReactElement {
  const look = useEditorTheme();
  const run = useEditorWorker();
  const { stored, ...opening } = useOpenStoredDrawing(documentId, run);
  useDrawingWorker(run);
  return (
    <EditorFrame opening={opening} look={look}>
      {stored ? <OpenDrawingEditor key={stored.id} stored={stored} run={run} look={look} /> : null}
    </EditorFrame>
  );
}

/** Props both open editors share. */
interface OpenEditorProps {
  /** The stored drawing as it was opened. */
  readonly stored: OpenedPatternDocument;
  /** Sends a request to the worker. */
  readonly run: EditorClient["run"];
  /** The look, and what changes it. */
  readonly look: EditorLook;
}

/** Props of {@link OpenVersionEditor}. */
interface OpenVersionEditorProps extends OpenEditorProps {
  /** The saved version. */
  readonly detail: PatternVersionDetail;
  /** The design title. */
  readonly title: string;
  /** Where leaving goes. */
  readonly backHref: string;
}

/**
 * Joins the drawing of a version with its storage and what an export prints: the title, the version and the client's
 * name.
 *
 * @param props - The version, its stored drawing, the title and the look.
 * @returns The workspace, or nothing before the document is open.
 */
function OpenVersionEditor({
  detail: { version },
  stored,
  run,
  title,
  backHref,
  look,
}: Readonly<OpenVersionEditorProps>): ReactElement | null {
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

/**
 * Joins a drawing without a pattern version with its storage. It prints its own title and newest version number.
 *
 * @param props - The stored drawing and the look.
 * @returns The workspace, or nothing before the document is open.
 */
function OpenDrawingEditor({ stored, run, look }: Readonly<OpenEditorProps>): ReactElement | null {
  const storage = useDocumentStorage(stored, run);
  const doc = useEditorStore((state) => state.history?.present);
  const newestVersionNo = storage.versions.data?.[0]?.versionNo;
  const source = useMemo(
    () => ({ meta: storedDocumentMeta(stored, newestVersionNo) }),
    [stored, newestVersionNo],
  );
  if (!doc) return null;
  return (
    <EditorWorkspace
      doc={doc}
      source={source}
      isEngineOther={false}
      storage={storage}
      variables={NO_VARIABLES}
      backHref={FILE_CARD_HREF}
      look={look}
    />
  );
}
