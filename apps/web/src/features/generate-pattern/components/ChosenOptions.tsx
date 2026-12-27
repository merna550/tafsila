"use client";
/** Ease and seam allowance of the chosen pattern: they start from its saved version, and the seam allowance stays folded away. */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import {
  EasePreference,
  SeamAllowanceFields,
  isDefaultSeamAllowance,
  type PatternOptionsValue,
} from "@/features/pattern-options";
import type { EaseProfile, EdgeKind } from "@tafsila/schemas";

/** Props for {@link ChosenOptions}. */
interface ChosenOptionsProps {
  /** The options shown. */
  readonly options: PatternOptionsValue;
  /** True when the pattern's details could not be loaded. */
  readonly failed: boolean;
  /** Sets the ease. */
  readonly onEase: (ease: EaseProfile) => void;
  /** Sets one seam allowance. */
  readonly onSeam: (kind: EdgeKind, mm: number) => void;
  /** Puts the seam allowances back to the defaults. */
  readonly onResetSeam: () => void;
}

/**
 * Renders the ease preference and the folded seam allowance fields.
 *
 * @param props - Options, failure flag and handlers.
 * @returns The section.
 */
export function ChosenOptions({
  options,
  failed,
  onEase,
  onSeam,
  onResetSeam,
}: Readonly<ChosenOptionsProps>): ReactElement {
  const t = useTranslations("generatePattern");
  return (
    <div className="flex flex-col gap-4" data-testid="generate-options">
      {failed ? (
        <p role="alert" className="text-danger">
          {t("detailFailed")}
        </p>
      ) : null}
      <EasePreference value={options.easeProfile} onChange={onEase} />
      <details className="rounded-lg border border-line p-3">
        <summary className="min-h-11 cursor-pointer text-base font-semibold text-text">
          {t("seamSummary")}
        </summary>
        <SeamAllowanceFields
          valueMm={options.seamAllowanceMm}
          isDefault={isDefaultSeamAllowance(options)}
          onChange={onSeam}
          onResetAll={onResetSeam}
        />
      </details>
    </div>
  );
}
