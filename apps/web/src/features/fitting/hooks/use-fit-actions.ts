"use client";
/** The two buttons of the fitting screen: apply the corrections to the pattern, or keep them as a note; maps each refusal to a message the tailor can act on. */
import type { FitCorrectionsResponse } from "@tafsila/schemas";
import { useToast } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { ApiError } from "@/shared/api";
import { useApiErrorHandler } from "@/shared/error-display";
import { useRouter, type AppLocale } from "@/shared/i18n";
import { useApplyFitCorrections } from "./use-fit-corrections";
import type { FitDraft } from "./use-fit-draft";

/** What {@link useFitActions} gives the screen. */
export interface FitActions {
  /** Saves the rows and applies them; resolves when done or refused. */
  readonly apply: (updateClient: boolean) => Promise<void>;
  /** Saves the rows as notes and goes back to the order. */
  readonly saveNote: () => Promise<void>;
  /** True while applying. */
  readonly applying: boolean;
  /** Lines explaining why the last apply was refused; empty when it was not. */
  readonly problem: readonly string[];
}

/**
 * Wires the apply and save-as-note buttons.
 *
 * @param orderId - Order id.
 * @param draft - The draft, saved before either button acts.
 * @param server - The corrections the server holds (to name the version in the success toast).
 * @returns The two actions and the state.
 */
export function useFitActions(orderId: string, draft: FitDraft, server: FitCorrectionsResponse): FitActions {
  const apply = useApplyFitCorrections(orderId);
  const { showToast } = useToast();
  const t = useTranslations("fitting.toasts");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const handleError = useApiErrorHandler();
  const [problem, setProblem] = useState<readonly string[]>([]);

  /**
   * Shows what a refused apply means; a changed or empty list is reloaded.
   *
   * @param error - What the API answered.
   */
  const refused = (error: unknown): void => {
    const code = error instanceof ApiError ? error.code : "";
    if (code === "FIT_CORRECTIONS_CHANGED" || code === "FIT_NOTHING_TO_APPLY") {
      draft.reset();
      showToast({ title: t(code === "FIT_NOTHING_TO_APPLY" ? "nothing" : "changed"), tone: "warning" });
    } else if (code === "PATTERN_INVALID" || code === "MEASUREMENTS_INVALID") {
      const issues = error instanceof ApiError ? error.issues : [];
      setProblem(
        issues.length > 0
          ? issues.map((i) => (locale === "ar" ? i.message_ar : i.message_en))
          : [t("invalid")],
      );
    } else {
      handleError(error);
    }
  };

  return {
    applying: apply.isPending,
    problem,
    apply: async (updateClient) => {
      setProblem([]);
      if (!(await draft.flush())) return;
      try {
        const result = await apply.mutateAsync(updateClient);
        draft.reset();
        showToast({ title: t("applied", { n: result.version.versionNo }), tone: "success" });
      } catch (error) {
        refused(error);
      }
    },
    saveNote: async () => {
      setProblem([]);
      if (!(await draft.flush())) return;
      showToast({ title: t("noted", { count: server.corrections.length }), tone: "success" });
      router.push(`/orders/${orderId}`);
    },
  };
}
