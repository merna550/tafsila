"use client";
/** The question that must be answered: is the line of the file the cut line or the stitch line? */
import { FormField, Input, Radio, RadioGroup } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useId, type ReactElement } from "react";
import { allowanceOf, type ImportAnswers, type LineAnswer } from "../model/import-state";

/** The answers in the order of the board. */
const LINES: readonly LineAnswer[] = ["with", "without"];

/** Props of {@link LineQuestion}. */
interface LineQuestionProps {
  /** The answers; `line` is null at first, so nothing is chosen. */
  readonly answers: ImportAnswers;
  /** Takes another line or allowance. */
  readonly onChange: (changed: Partial<Pick<ImportAnswers, "line" | "allowanceCm">>) => void;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * Renders the two answers and, for a line with an allowance, how wide it is.
 *
 * @param props - The answers and the handler.
 * @returns The question.
 */
export function LineQuestion({ answers, onChange, dir }: Readonly<LineQuestionProps>): ReactElement {
  const t = useTranslations("patternImport.line");
  const id = useId();
  const { line, allowanceCm } = answers;
  return (
    <section className="flex flex-col gap-2">
      <h3 id={`${id}-title`} className="m-0 text-base font-semibold">
        {t("title")}
      </h3>
      <p id={`${id}-note`} className="m-0 text-sm text-muted">
        {t("note")}
      </p>
      <RadioGroup
        value={line ?? ""}
        onValueChange={(value) => onChange({ line: value as LineAnswer })}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-note`}
        aria-required
        dir={dir}
      >
        {LINES.map((answer) => (
          <label
            key={answer}
            htmlFor={`${id}-${answer}`}
            className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 ${
              line === answer ? "border-primary bg-primary-soft" : "border-border bg-surface"
            }`}
          >
            <Radio id={`${id}-${answer}`} value={answer} data-testid={`import-line-${answer}`} />
            {t(answer)}
          </label>
        ))}
      </RadioGroup>
      {line === "with" ? (
        <FormField
          label={t("allowance")}
          hint={t("allowanceHint")}
          error={allowanceOf(allowanceCm) === null ? t("allowanceError") : undefined}
        >
          {(control) => (
            <Input
              {...control}
              dir="ltr"
              inputMode="decimal"
              autoComplete="off"
              value={allowanceCm}
              onChange={(event) => onChange({ allowanceCm: event.target.value })}
              data-testid="import-allowance"
            />
          )}
        </FormField>
      ) : null}
    </section>
  );
}
