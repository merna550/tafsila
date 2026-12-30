"use client";
/** Hook that keeps the drawing on the device as a file, for when the server cannot be reached. */
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { documentFileName, downloadBytes } from "@/shared/pattern-export";
import { useEditorStore } from "./use-editor-store";

/**
 * Gives the function that downloads the drawing as it is on screen. It needs no server.
 *
 * @param title - The design title.
 * @param versionNo - The version number.
 * @returns The function.
 */
export function useDownloadCopy(title: string, versionNo: number): () => void {
  const t = useTranslations("patternEditor.copy");
  const { showToast } = useToast();
  return useCallback(() => {
    const doc = useEditorStore.getState().history?.present;
    if (!doc) return;
    const { buffer } = new TextEncoder().encode(JSON.stringify(doc));
    downloadBytes(buffer, documentFileName(title, versionNo), "application/json");
    showToast({ title: t("done"), description: t("text"), tone: "info" });
  }, [title, versionNo, showToast, t]);
}
