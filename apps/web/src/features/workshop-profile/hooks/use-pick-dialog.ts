"use client";
/** State and actions of the pick dialog: the chosen photos, captions, uploads still to add, the confirmation and the add. */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useApiErrorHandler } from "@/shared/error-display";
import { ImagePrepareError } from "@/shared/image-prepare";
import { targetKey, toAddRequests, toggleKey, type PickTarget } from "../model/pick-selection";
import { useAddPortfolioItems, useUploadPortfolioPhoto } from "./use-portfolio";

/** A photo uploaded in this dialog: its object path and a local preview. */
export interface UploadedPhoto {
  readonly path: string;
  readonly preview: string;
}

/** What the dialog reads and calls. */
export interface PickDialogState {
  readonly selected: readonly string[];
  readonly captions: Readonly<Record<string, string>>;
  readonly uploads: readonly UploadedPhoto[];
  readonly confirmed: boolean;
  readonly problem: string | undefined;
  readonly uploading: boolean;
  readonly adding: boolean;
  readonly toggle: (key: string) => void;
  readonly setCaption: (key: string, value: string) => void;
  readonly setConfirmed: (value: boolean) => void;
  readonly upload: (files: readonly File[]) => Promise<void>;
  readonly submit: () => Promise<void>;
}

/**
 * Keeps the dialog's choices.
 *
 * @param room - How many more photos the portfolio can take.
 * @param orderTargets - Every delivered order photo offered.
 * @param onDone - Called after the photos were added.
 * @returns State and actions.
 */
export function usePickDialog(
  room: number,
  orderTargets: readonly PickTarget[],
  onDone: () => void,
): PickDialogState {
  const t = useTranslations("workshopProfile.pick");
  const handleError = useApiErrorHandler();
  const upload = useUploadPortfolioPhoto();
  const add = useAddPortfolioItems();
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [captions, setCaptions] = useState<Readonly<Record<string, string>>>({});
  const [uploads, setUploads] = useState<readonly UploadedPhoto[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [problem, setProblem] = useState<string | undefined>();
  const uploadTargets: PickTarget[] = uploads.map((photo) => ({ kind: "upload", path: photo.path }));
  return {
    selected,
    captions,
    uploads,
    confirmed,
    problem,
    uploading: upload.isPending,
    adding: add.isPending,
    toggle: (key: string) => setSelected((current) => toggleKey(current, key, room)),
    setCaption: (key: string, value: string) => setCaptions((current) => ({ ...current, [key]: value })),
    setConfirmed,
    // Prepares and uploads the chosen files; each one that succeeds is chosen for adding.
    upload: async (files: readonly File[]) => {
      setProblem(undefined);
      for (const file of files) {
        try {
          const path = await upload.mutateAsync(file);
          setUploads((current) => [...current, { path, preview: URL.createObjectURL(file) }]);
          setSelected((current) => toggleKey(current, targetKey({ kind: "upload", path }), room));
        } catch (error) {
          if (error instanceof ImagePrepareError) setProblem(t("uploadFailed"));
          else handleError(error, "action");
          return;
        }
      }
    },
    // Adds the chosen photos; closes the dialog when all were added.
    submit: async () => {
      try {
        await add.mutateAsync(toAddRequests([...orderTargets, ...uploadTargets], selected, captions));
        onDone();
      } catch (error) {
        handleError(error, "action");
      }
    },
  };
}
