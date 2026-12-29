"use client";
/** Hook that says once that the design no longer reaches the drawing, at the first change of a line. */
import type { PatternDocument } from "@tafsila/schemas";
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { isEditedByHand } from "../model/editor-state";

/**
 * Shows the notice.
 *
 * @param doc - The document.
 */
export function useFirstEditNotice(doc: PatternDocument): void {
  const t = useTranslations("patternEditor.firstEdit");
  const { showToast } = useToast();
  const isEdited = isEditedByHand(doc);
  const wasShown = useRef(isEdited);
  useEffect(() => {
    if (!isEdited || wasShown.current) return;
    wasShown.current = true;
    showToast({ title: t("title"), description: t("text"), tone: "info" });
  }, [isEdited, showToast, t]);
}
