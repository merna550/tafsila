/** The marks card: the numbered list of what was pinned (there is no mannequin picture; the list carries the same numbers as the rows). */
import { Card } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { signedCm, type DraftRow } from "../model/fit-draft";

/**
 * Renders the numbered marks with their signed change in cm.
 *
 * @param props - The rows with a real change.
 * @param props.rows - The rows.
 * @returns The card.
 */
export function FitMarks({ rows }: Readonly<{ rows: readonly DraftRow[] }>): ReactElement {
  const t = useTranslations("fitting.marks");
  const labels = useTranslations("measurements.labels");
  const marked = rows.flatMap((row, index) => (row.deltaMm === 0 ? [] : [{ row, number: index + 1 }]));
  return (
    <Card title={t("title")}>
      {marked.length === 0 ? <p className="m-0 text-sm text-muted">{t("empty")}</p> : null}
      <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t("title")}>
        {marked.map(({ row, number }) => (
          <li key={row.key} className="flex items-center gap-3 text-sm">
            <span
              aria-hidden="true"
              className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                row.deltaMm > 0 ? "bg-accent text-on-accent" : "bg-primary text-on-primary"
              }`}
            >
              {number}
            </span>
            <span className="flex-1 font-semibold text-text">{labels(row.key)}</span>
            <bdi className="font-bold text-text">{signedCm(row.deltaMm)}</bdi>
          </li>
        ))}
      </ol>
    </Card>
  );
}
