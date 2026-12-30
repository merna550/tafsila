"use client";
/** The true size: the width of the largest piece, and a tick when the file leaves the size or the pieces open. */
import type { ImportedDrawing } from "@tafsila/pattern-document";
import { Checkbox, FormField, Input } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useId, type ReactElement } from "react";
import { correctionOf, type ImportAnswers } from "../model/import-state";
import { Notice } from "./Notice";

/** Props of {@link SizeQuestion}. */
interface SizeQuestionProps {
  /** What was found. */
  readonly drawing: ImportedDrawing;
  /** The answers. */
  readonly answers: ImportAnswers;
  /** Takes another width. */
  readonly onWidth: (widthCm: string) => void;
  /** Takes the confirmation. */
  readonly onCheck: (isChecked: boolean) => void;
}

/**
 * Renders the warnings, the width and the confirmation. CSS that may hide or move something is never applied, so its
 * warning comes first: a piece her program does not show can be among the ones listed here.
 *
 * @param props - The drawing, the answers and the handlers.
 * @returns The question.
 */
export function SizeQuestion({
  drawing,
  answers,
  onWidth,
  onCheck,
}: Readonly<SizeQuestionProps>): ReactElement {
  const t = useTranslations("patternImport.size");
  const checkId = useId();
  const hasStyles = drawing.leftOut.styles > 0;
  const isWrong = correctionOf(drawing, answers.widthCm) === null;
  return (
    <div className="flex flex-col gap-3">
      {hasStyles ? (
        <Notice tone="warning" title={t("stylesTitle")} testId="import-style-warning">
          <p className="m-0">{t("stylesText")}</p>
        </Notice>
      ) : null}
      {!drawing.isSizeKnown && !hasStyles ? (
        <Notice tone="warning" title={t("unknownTitle")} testId="import-size-warning">
          <p className="m-0">{t("unknownText")}</p>
        </Notice>
      ) : null}
      <FormField label={t("width")} hint={t("widthHint")} error={isWrong ? t("widthError") : undefined}>
        {(control) => (
          <Input
            {...control}
            dir="ltr"
            inputMode="decimal"
            autoComplete="off"
            value={answers.widthCm}
            onChange={(event) => onWidth(event.target.value)}
            data-testid="import-width"
          />
        )}
      </FormField>
      {drawing.isSizeKnown ? null : (
        <div className="flex items-center gap-3">
          <Checkbox
            id={checkId}
            checked={answers.isChecked}
            onCheckedChange={(checked) => onCheck(checked === true)}
            data-testid="import-check"
          />
          <label htmlFor={checkId} className="flex min-h-11 flex-1 cursor-pointer items-center">
            {hasStyles ? t("checkStyles") : t("check")}
          </label>
        </div>
      )}
    </div>
  );
}
