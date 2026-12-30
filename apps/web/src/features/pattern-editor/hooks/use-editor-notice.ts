"use client";
/** Hook that says why the editor refused something: a locked layer, or a shape that is too small. */
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useEditorStore } from "./use-editor-store";

/** Shows each new notice of the store once. */
export function useEditorNotice(): void {
  const t = useTranslations("patternEditor.notices");
  const { showToast } = useToast();
  useEffect(
    () =>
      useEditorStore.subscribe(({ notice }, before) => {
        if (notice && notice !== before.notice) showToast({ title: t(notice.key), tone: "warning" });
      }),
    [showToast, t],
  );
}
