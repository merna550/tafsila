/** The corrections card: one row per measurement with a numbered mark, - / + in 0.5 cm steps and a note, and a picker for another correction. */
import type { MeasurementField } from "@tafsila/schemas";
import { Card, Select } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { cmText, freeKeys, signedCm, type DraftRow } from "../model/fit-draft";

/** Props for {@link FitRows}. */
export interface FitRowsProps {
  /** The rows, in mark order. */
  readonly rows: readonly DraftRow[];
  /** Measurements of the linked pattern in mm, to show "was"; empty without a pattern. */
  readonly baseMm: Readonly<Record<string, number>>;
  /** Moves a row by one step. */
  readonly onStep: (key: MeasurementField, direction: 1 | -1) => void;
  /** Changes a note. */
  readonly onNote: (key: MeasurementField, note: string) => void;
  /** Adds a row for a measurement. */
  readonly onAdd: (key: MeasurementField) => void;
}

/** Class of the - and + buttons: a 44 px touch target. */
const STEP_BUTTON =
  "flex size-11 items-center justify-center text-xl font-semibold text-text hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus";

/**
 * The colour of a mark and of its value: indigo for taking in, orange for letting out.
 *
 * @param deltaMm - The change.
 * @returns The two classes.
 */
function tone(deltaMm: number): { readonly badge: string; readonly value: string } {
  return deltaMm > 0
    ? { badge: "bg-accent text-on-accent", value: "text-accent" }
    : { badge: "bg-primary text-on-primary", value: "text-primary" };
}

/** Props for {@link FitRow}. */
interface FitRowProps {
  readonly row: DraftRow;
  readonly position: number;
  readonly baseMm: number | undefined;
  readonly onStep: FitRowsProps["onStep"];
  readonly onNote: FitRowsProps["onNote"];
}

/**
 * One correction: mark, name, the value before, the stepper and the note.
 *
 * @param props - The row and its handlers.
 * @returns The list item.
 */
function FitRow({ row, position, baseMm, onStep, onNote }: Readonly<FitRowProps>): ReactElement {
  const t = useTranslations("fitting.rows");
  const name = useTranslations("measurements.labels")(row.key);
  const colours = tone(row.deltaMm);
  return (
    <li className="flex flex-col gap-3 border-b border-line py-4 last:border-b-0 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          aria-hidden="true"
          className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${colours.badge}`}
        >
          {position}
        </span>
        <div className="min-w-0">
          <p className="m-0 text-base font-bold text-text">{name}</p>
          {baseMm === undefined ? null : (
            <p className="m-0 text-sm text-muted">{t("was", { value: cmText(baseMm) })}</p>
          )}
        </div>
      </div>
      <div className="flex items-center self-start overflow-hidden rounded-md border border-line" dir="ltr">
        <button
          type="button"
          className={STEP_BUTTON}
          aria-label={t("minus", { name })}
          onClick={() => onStep(row.key, -1)}
        >
          &minus;
        </button>
        <output
          aria-label={t("value", { name })}
          className={`min-w-16 px-2 text-center text-lg font-bold ${colours.value}`}
          data-testid={`fit-value-${row.key}`}
        >
          {signedCm(row.deltaMm)}
        </output>
        <button
          type="button"
          className={STEP_BUTTON}
          aria-label={t("plus", { name })}
          onClick={() => onStep(row.key, 1)}
        >
          +
        </button>
      </div>
      <input
        type="text"
        value={row.note}
        maxLength={200}
        aria-label={t("note", { name })}
        placeholder={t("notePlaceholder")}
        onChange={(event) => onNote(row.key, event.target.value)}
        className="min-h-11 w-full min-w-0 rounded-md border border-line bg-background px-3 text-sm text-text placeholder:text-muted focus-visible:outline-2 focus-visible:outline-focus sm:w-56"
      />
    </li>
  );
}

/**
 * Renders the card; when no row is left to add the picker is hidden.
 *
 * @param props - The rows and the handlers.
 * @returns The card.
 */
export function FitRows({ rows, baseMm, onStep, onNote, onAdd }: Readonly<FitRowsProps>): ReactElement {
  const t = useTranslations("fitting.rows");
  const labels = useTranslations("measurements.labels");
  const locale = useLocale() as AppLocale;
  const free = freeKeys(rows);
  return (
    <Card title={t("title")}>
      <p className="m-0 mb-2 text-sm text-muted">{t("description")}</p>
      {rows.length === 0 ? <p className="m-0 py-3 text-sm text-muted">{t("empty")}</p> : null}
      <ul className="m-0 list-none p-0">
        {rows.map((row, index) => (
          <FitRow
            key={row.key}
            row={row}
            position={index + 1}
            baseMm={baseMm[row.key]}
            onStep={onStep}
            onNote={onNote}
          />
        ))}
      </ul>
      {free.length === 0 ? null : (
        <div className="mt-3 max-w-xs">
          <Select
            value=""
            dir={DIRECTION[locale]}
            aria-label={t("addLabel")}
            placeholder={t("add")}
            options={free.map((key) => ({ value: key, label: labels(key) }))}
            onValueChange={(key) => onAdd(key as MeasurementField)}
          />
        </div>
      )}
    </Card>
  );
}
