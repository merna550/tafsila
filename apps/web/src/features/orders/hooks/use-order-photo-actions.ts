"use client";
/** Hook behind the photo strip: adds the chosen files one after another and removes one, with a toast or a message for each failure. */
import { MAX_ORDER_PHOTOS } from "@tafsila/schemas";
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useApiErrorHandler } from "@/shared/error-display";
import { ImagePrepareError, type ImagePrepareCode } from "@/shared/image-prepare";
import { useAddOrderPhoto, useRemoveOrderPhoto } from "./use-order-photos";

/** Message key (under `uploadDesign.errors`) per preparation failure. */
const PREPARE_ERROR_KEYS: Record<ImagePrepareCode, "heic" | "tooLarge" | "unreadable"> = {
  heic_unsupported: "heic",
  output_too_large: "tooLarge",
  unreadable: "unreadable",
};

/** What the strip needs. */
export interface OrderPhotoActions {
  /** Adds the files in order, stopping at the limit; never rejects. */
  readonly add: (files: readonly File[], held: number) => Promise<void>;
  /** Removes the photo at a position; never rejects. */
  readonly remove: (index: number) => Promise<void>;
  /** The message of the last file that could not be added, or undefined. */
  readonly problem: string | undefined;
  /** True while a photo is being added. */
  readonly adding: boolean;
  /** True while a photo is being removed. */
  readonly removing: boolean;
}

/**
 * Prepares the add and remove actions of one order's photos.
 *
 * @param orderId - Order id.
 * @returns The actions and their state.
 */
export function useOrderPhotoActions(orderId: string): OrderPhotoActions {
  const t = useTranslations("uploadDesign.errors");
  const toasts = useTranslations("orders.photos");
  const { showToast } = useToast();
  const handleError = useApiErrorHandler();
  const addPhoto = useAddOrderPhoto(orderId);
  const removePhoto = useRemoveOrderPhoto(orderId);
  const [problem, setProblem] = useState<string | undefined>();
  /**
   * Explains a failure: a preparation failure inline, anything else through the shared error handler.
   *
   * @param error - What failed.
   */
  const explain = (error: unknown): void => {
    if (error instanceof ImagePrepareError) setProblem(t(PREPARE_ERROR_KEYS[error.code]));
    else handleError(error, "action");
  };
  return {
    add: async (files, held) => {
      setProblem(undefined);
      for (const file of files.slice(0, Math.max(0, MAX_ORDER_PHOTOS - held))) {
        try {
          await addPhoto.mutateAsync(file);
        } catch (error) {
          explain(error);
          return;
        }
      }
    },
    remove: async (index) => {
      setProblem(undefined);
      try {
        await removePhoto.mutateAsync(index);
        showToast({ title: toasts("removed"), tone: "success" });
      } catch (error) {
        handleError(error, "action");
      }
    },
    problem,
    adding: addPhoto.isPending,
    removing: removePhoto.isPending,
  };
}
