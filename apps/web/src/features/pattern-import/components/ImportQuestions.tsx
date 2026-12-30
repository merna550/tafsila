"use client";
/** The part of the dialog after a file was read: what was found, the pieces, the size and the line. */
import type { ReactElement } from "react";
import { useTranslations } from "next-intl";
import type { ImportStep } from "../hooks/use-import-pattern";
import { correctionOf, withChange, withPiece, type ImportAnswers } from "../model/import-state";
import { FileSummary } from "./FileSummary";
import { LineQuestion } from "./LineQuestion";
import { Notice } from "./Notice";
import { PieceList } from "./PieceList";
import { SizeCheck, SizeQuestion } from "./SizeQuestion";

/** Props of {@link ImportQuestions}. */
interface ImportQuestionsProps {
  /** The file and the answers. */
  readonly step: Extract<ImportStep, { kind: "ready" }>;
  /** Takes new answers. */
  readonly onAnswer: (answers: ImportAnswers) => void;
  /** While true nothing can be changed. */
  readonly disabled: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * Renders the questions. Our own files name their stitch lines, so only they are not asked for the line.
 *
 * @param props - The file, the answers and the handler.
 * @returns The questions.
 */
export function ImportQuestions({
  step,
  onAnswer,
  disabled,
  dir,
}: Readonly<ImportQuestionsProps>): ReactElement {
  const t = useTranslations("patternImport");
  const { file, answers } = step;
  const { drawing } = file;
  return (
    <fieldset disabled={disabled} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
      <FileSummary file={file} />
      <SizeQuestion
        drawing={drawing}
        answers={answers}
        onWidth={(widthCm) => onAnswer(withChange(answers, { widthCm }))}
      />
      <PieceList
        pieces={drawing.pieces}
        correction={correctionOf(drawing, answers.widthCm) ?? 1}
        answers={answers}
        onChoose={(id, isChosen) => onAnswer(withPiece(answers, id, isChosen))}
      />
      <SizeCheck
        drawing={drawing}
        answers={answers}
        onCheck={(isChecked) => onAnswer({ ...answers, isChecked })}
      />
      {drawing.isOwnFile ? (
        <p className="m-0 rounded-md bg-background p-3" data-testid="import-own-file">
          {t("line.ownFile")}
        </p>
      ) : (
        <LineQuestion
          answers={answers}
          onChange={(changed) => onAnswer(withChange(answers, changed))}
          dir={dir}
        />
      )}
      {answers.refused.length > 0 ? (
        <Notice tone="warning" title={t("refused.title")} testId="import-refused-pieces">
          <p className="m-0">{t("refused.text", { count: answers.refused.length })}</p>
        </Notice>
      ) : null}
      {answers.problem === null ? null : (
        <Notice tone="danger" title={t(`problems.${answers.problem}.title`)} testId="import-problem">
          <p className="m-0">{t("tryAgain")}</p>
        </Notice>
      )}
    </fieldset>
  );
}
