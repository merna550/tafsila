"use client";
/** Hook that connects the open drawing with its stored document: autosave, versions and conflicts (issue #575, ADR-549). */
import type { ApiError } from "@/shared/api";
import type { PatternDocumentVersion } from "@tafsila/schemas";
import { useToast } from "@tafsila/ui";
import { useMutation, type UseQueryResult } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  fetchPatternDocument,
  isDocumentConflict,
  useAutosave,
  useDeletePatternDocumentVersion,
  useKeepPatternDocumentVersion,
  usePatternDocumentVersions,
  useRestorePatternDocumentVersion,
  type OpenedPatternDocument,
} from "@/entities/pattern-document";
import { useApiErrorHandler } from "@/shared/error-display";
import type { EditorClient } from "@/shared/pattern-editor";
import { saveStatusOf, type SaveStatus } from "../model/save-status";
import type { VersionRow } from "../model/version-rows";
import { useEditorStore } from "./use-editor-store";
import { drawDocument } from "./use-open-document";

/** What can be done with the versions. */
interface VersionActions {
  /** Keeps the drawing as it is now. */
  readonly keepVersion: () => void;
  /** Brings a version back; the server keeps the drawing before it. */
  readonly restoreVersion: (version: VersionRow) => void;
  /** Deletes a version. */
  readonly deleteVersion: (version: VersionRow) => void;
}

/** What the screen can do with the stored document. */
export interface DocumentStorage extends VersionActions {
  /** What to say about saving. */
  readonly status: SaveStatus;
  /** Why the server refused the drawing, while the status is `failed`. */
  readonly error: ApiError | null;
  /** Sends unsaved edits now; true when the server has everything. */
  readonly save: () => Promise<boolean>;
  /** The kept versions, newest first. */
  readonly versions: UseQueryResult<PatternDocumentVersion[]>;
  /** True while a version is kept, restored or deleted, or a conflict is settled. */
  readonly isBusy: boolean;
  /** Settles a conflict: goes on with the drawing the server has. */
  readonly openOther: () => void;
  /** Settles a conflict: goes on with this drawing; the other one is kept as a version. */
  readonly keepMine: () => void;
}

/**
 * Sends every change of the drawing to the autosave. A drawing that was just opened or restored is no change.
 *
 * @param change - Takes the document after an edit.
 */
function useSaveEdits(change: ReturnType<typeof useAutosave>["change"]): void {
  useEffect(
    () =>
      useEditorStore.subscribe(({ history, opened }, before) => {
        if (!history || opened !== before.opened) return;
        if (history.present !== before.history?.present) change(history.present);
      }),
    [change],
  );
}

/** What the actions on versions work with. */
interface VersionTools {
  /** Document id. */
  readonly id: string;
  /** The autosave of the document. */
  readonly autosave: Pick<ReturnType<typeof useAutosave>, "flush" | "revision">;
  /** Runs one action at a time and shows its error. */
  readonly act: (work: () => Promise<void>) => void;
  /** Shows a stored state in place of the drawing on screen. */
  readonly show: (next: OpenedPatternDocument) => Promise<void>;
}

/**
 * The actions on the versions. Keeping and restoring save first, so the server works with what is on screen.
 *
 * @param tools - The document, its autosave and how to run and show.
 * @returns The actions.
 */
function useVersionActions({ id, autosave, act, show }: VersionTools): VersionActions {
  const t = useTranslations("patternEditor.versions");
  const { showToast } = useToast();
  const keep = useKeepPatternDocumentVersion(id);
  const restore = useRestorePatternDocumentVersion(id);
  const remove = useDeletePatternDocumentVersion(id);
  /**
   * Runs an action once the server has the drawing on screen.
   *
   * @param work - The action; it gets the stored revision.
   * @returns Nothing; a failure is shown.
   */
  const afterSave = (work: (baseRevision: number) => Promise<void>): void =>
    act(async () => {
      if (await autosave.flush()) await work(autosave.revision());
      else showToast({ title: t("notSaved"), tone: "warning" });
    });
  return {
    keepVersion: () =>
      afterSave(async (baseRevision) => {
        const { versionNo } = await keep.mutateAsync(baseRevision);
        showToast({ title: t("kept", { n: versionNo }), tone: "success" });
      }),
    restoreVersion: ({ id: versionId, versionNo }) =>
      afterSave(async (baseRevision) => {
        await show(await restore.mutateAsync({ versionId, baseRevision }));
        showToast({
          title: t("restored", { n: versionNo }),
          description: t("restoredText"),
          tone: "success",
        });
      }),
    deleteVersion: ({ id: versionId, versionNo }) =>
      act(async () => {
        await remove.mutateAsync(versionId);
        showToast({ title: t("deleted", { n: versionNo }), tone: "success" });
      }),
  };
}

/**
 * Saves the open drawing by itself and gives the actions on its versions. Give the component that calls it
 * `key={stored.id}`.
 *
 * @param stored - The document as it was opened.
 * @param run - Sends a request to the worker.
 * @returns The status and the actions.
 */
export function useDocumentStorage(stored: OpenedPatternDocument, run: EditorClient["run"]): DocumentStorage {
  const { id } = stored;
  const t = useTranslations("patternEditor.versions");
  const { showToast } = useToast();
  const handleError = useApiErrorHandler();
  const autosave = useAutosave(stored);
  const { state, change, flush, adopt } = autosave;
  const versions = usePatternDocumentVersions(id);
  const keep = useKeepPatternDocumentVersion(id);
  // Keeping or restoring a version can meet a conflict too; the autosave does not know about that one.
  const [isRefused, setIsRefused] = useState(false);
  const { mutate: act, isPending: isBusy } = useMutation({
    networkMode: "always",
    mutationFn: (work: () => Promise<void>) => work(),
    onError: (error) => (isDocumentConflict(error) ? setIsRefused(true) : handleError(error)),
  });
  useSaveEdits(change);

  /**
   * Goes on from a stored state.
   *
   * @param next - The document as the server has it.
   */
  const goOnFrom = (next: OpenedPatternDocument): void => {
    adopt(next);
    setIsRefused(false);
  };
  /**
   * Shows a stored state in place of the drawing on screen.
   *
   * @param next - The document as the server has it.
   */
  const show = async (next: OpenedPatternDocument): Promise<void> => {
    const answer = await drawDocument(run, next.document);
    if (!answer) return;
    goOnFrom(next);
    useEditorStore.getState().open(id, next.document, answer);
  };
  return {
    ...useVersionActions({ id, autosave, act, show }),
    status: saveStatusOf(state, isRefused),
    error: state.status === "failed" ? state.error : null,
    save: flush,
    versions,
    isBusy,
    openOther: () =>
      act(async () => {
        await show(await fetchPatternDocument(id));
        // The other page may have kept versions too.
        void versions.refetch();
      }),
    keepMine: () =>
      act(async () => {
        const other = await fetchPatternDocument(id);
        const { versionNo } = await keep.mutateAsync(other.revision);
        goOnFrom(other);
        change(useEditorStore.getState().history!.present);
        await flush();
        showToast({ title: t("otherKept", { n: versionNo }), tone: "success" });
      }),
  };
}
