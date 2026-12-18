"use client";
/** The three buttons of the pricing screen: save the quote as a template, set the price on the order (save, then apply); refusals come from the API's own messages. */
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useApiErrorHandler } from "@/shared/error-display";
import { useRouter } from "@/shared/i18n";
import { toLineInputs, toSaveInput, type PricingDraft } from "../model/pricing-draft";
import { useApplyQuote, useCreateTemplate, useSaveQuote } from "./use-quote-actions";

/** What {@link usePricingActions} gives the screen. */
export interface PricingActions {
  /** Saves the quote, sets its price on the order and goes back to the order. */
  readonly setPrice: () => Promise<void>;
  /** Saves the lines and margin as a template; resolves true when it worked. */
  readonly saveTemplate: (name: string, garmentType: string | null) => Promise<boolean>;
  /** True while saving or applying. */
  readonly busy: boolean;
}

/**
 * Wires the screen's actions to the API and to the toasts.
 *
 * @param orderId - Order id.
 * @param draft - The draft to save.
 * @param overheadPercent - Overhead percent of the loaded quote.
 * @returns The actions.
 */
export function usePricingActions(
  orderId: string,
  draft: PricingDraft,
  overheadPercent: number,
): PricingActions {
  const save = useSaveQuote(orderId);
  const apply = useApplyQuote(orderId);
  const create = useCreateTemplate();
  const { showToast } = useToast();
  const t = useTranslations("pricing.toasts");
  const router = useRouter();
  const handleError = useApiErrorHandler();
  return {
    busy: save.isPending || apply.isPending || create.isPending,
    setPrice: async () => {
      const body = toSaveInput(draft, overheadPercent);
      if (body === null) return;
      try {
        await save.mutateAsync(body);
        await apply.mutateAsync();
        showToast({ title: t("priceSet"), tone: "success" });
        router.push(`/orders/${orderId}`);
      } catch (error) {
        handleError(error);
      }
    },
    saveTemplate: async (name, garmentType) => {
      const lines = toLineInputs(draft.lines);
      if (lines === null) return false;
      try {
        await create.mutateAsync({ name, garmentType, lines, marginPercent: draft.margin });
        showToast({ title: t("templateSaved"), tone: "success" });
        return true;
      } catch (error) {
        handleError(error);
        return false;
      }
    },
  };
}
