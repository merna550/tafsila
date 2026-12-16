"use client";
/** The messages under the table: typing problems per cell and the rule messages the server gave (in the page language). */
import type { MeasurementField } from "@tafsila/schemas";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { ApiIssue, Locale } from "@/shared/api";
import type { CellEditing } from "../hooks/use-cell-editing";

/**
 * Renders the list, or nothing when there is no problem.
 *
 * @param props - The editing state.
 * @param props.editing - Typing problems and rule messages.
 * @returns The alert list or null.
 */
export function CellProblems({ editing }: Readonly<{ editing: CellEditing }>): ReactElement | null {
  const t = useTranslations("sizeCharts.errors");
  const labels = useTranslations("measurements.labels");
  const locale = useLocale() as Locale;
  const typed = Object.entries(editing.errors);
  if (typed.length === 0 && editing.issues.length === 0) return null;
  /**
   * The rule message in the page language.
   *
   * @param issue - The rule message.
   * @returns The text.
   */
  const text = (issue: ApiIssue): string => (locale === "ar" ? issue.message_ar : issue.message_en);
  return (
    <ul role="alert" className="flex flex-col gap-1 rounded-md border border-danger p-3 text-sm text-danger">
      {typed.map(([key, error]) => (
        <li key={key}>
          {labels(key.slice(key.lastIndexOf(".") + 1) as MeasurementField)}: {t(error)}
        </li>
      ))}
      {editing.issues.map((issue, index) => (
        <li key={`${issue.code}-${index}`}>
          {t("ruleIn", { size: issue.size ?? "", message: text(issue) })}
        </li>
      ))}
    </ul>
  );
}
