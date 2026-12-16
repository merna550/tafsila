"use client";
/** Dialog to grade a chart: the base size's values, a step per measurement, and a preview of the largest size. */
import { MEASUREMENT_FIELDS, type MeasurementField, type WorkshopSizeChart } from "@tafsila/schemas";
import { Button, Dialog, Input } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { cellMm, cellText, previewGrade } from "../model/chart-grid";
import { parseCm } from "@tafsila/utils";

/** Props for {@link AutoGradeDialog}. */
interface AutoGradeDialogProps {
  /** Whether the dialog is open. */
  readonly open: boolean;
  /** Called when it asks to open or close. */
  readonly onOpenChange: (open: boolean) => void;
  /** The chart to grade. */
  readonly chart: WorkshopSizeChart;
  /** Called with the steps in millimetres. */
  readonly onApply: (steps: Partial<Record<MeasurementField, number>>) => void;
  /** True while saving. */
  readonly pending: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/** Fields that have a value in the base size. */
type Texts = Partial<Record<MeasurementField, string>>;

/**
 * Turns the typed steps into millimetres; empty and invalid boxes are left out.
 *
 * @param texts - Typed centimetres per measurement.
 * @returns Millimetres per measurement.
 */
function toSteps(texts: Texts): Partial<Record<MeasurementField, number>> {
  const steps: Partial<Record<MeasurementField, number>> = {};
  for (const [field, text] of Object.entries(texts)) {
    const parsed = parseCm(text);
    if (parsed.kind === "value") steps[field as MeasurementField] = parsed.mm;
  }
  return steps;
}

/**
 * The measurements the base size has a value for: only those can be graded.
 *
 * @param chart - The chart.
 * @returns Measurement names.
 */
function baseFields(chart: WorkshopSizeChart): MeasurementField[] {
  return MEASUREMENT_FIELDS.filter((field) => cellMm(chart.sizes, chart.baseSize, field) !== undefined);
}

/** Props for {@link GradeRow}. */
interface GradeRowProps {
  /** The measurement. */
  readonly field: MeasurementField;
  /** The chart. */
  readonly chart: WorkshopSizeChart;
  /** Typed step (centimetres). */
  readonly text: string;
  /** Called with the typed step. */
  readonly onText: (text: string) => void;
  /** The measurement's value in the largest size after grading. */
  readonly previewText: string;
}

/**
 * One measurement: the base value, the step box and the preview of the largest size.
 *
 * @param props - The measurement, the chart and the typed step.
 * @returns The row.
 */
function GradeRow({ field, chart, text, onText, previewText }: Readonly<GradeRowProps>): ReactElement {
  const t = useTranslations("sizeCharts.grade");
  const labels = useTranslations("measurements.labels");
  return (
    <tr className="border-t border-line">
      <th scope="row" className="p-2 text-start font-semibold">
        {labels(field)}
      </th>
      <td className="p-2 font-semibold">{cellText(chart.sizes, chart.baseSize, field)}</td>
      <td className="p-2">
        <span className="flex items-center gap-2">
          <span aria-hidden="true">±</span>
          <span className="w-24">
            <Input
              inputMode="decimal"
              autoComplete="off"
              aria-label={`${labels(field)} ${t("step")}`}
              value={text}
              onChange={(e) => onText(e.target.value)}
            />
          </span>
          <span className="text-sm text-muted">{t("cm")}</span>
        </span>
      </td>
      <td className="p-2 text-muted">{previewText}</td>
    </tr>
  );
}

/**
 * The body of the dialog; mounted only while open so the boxes start empty each time.
 *
 * @param props - The chart, handlers and direction.
 * @returns The form.
 */
function GradeForm({
  chart,
  onApply,
  onOpenChange,
  pending,
}: Readonly<Omit<AutoGradeDialogProps, "open" | "dir">>): ReactElement {
  const t = useTranslations("sizeCharts.grade");
  const [texts, setTexts] = useState<Texts>({});
  const steps = toSteps(texts);
  const last = chart.sizeOrder[chart.sizeOrder.length - 1] as string;
  const preview = previewGrade(chart, steps);
  const fields = baseFields(chart);
  const stepCount = Object.keys(steps).length;
  const heads = [t("measurement"), t("baseValue", { base: chart.baseSize }), t("step"), t("previewLabel")];
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (stepCount > 0) onApply(steps);
      }}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-collapse">
          <thead className="text-sm text-muted">
            <tr>
              {heads.map((head) => (
                <th key={head} scope="col" className="p-2 text-start font-semibold">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fields.map((field) => (
              <GradeRow
                key={field}
                field={field}
                chart={chart}
                text={texts[field] ?? ""}
                onText={(text) => setTexts((old) => ({ ...old, [field]: text }))}
                previewText={cellText(preview, last, field)}
              />
            ))}
          </tbody>
        </table>
      </div>
      <p className="rounded-md bg-primary-soft p-3 text-sm text-primary">{t("keep")}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="submit" disabled={pending || stepCount === 0}>
          {t("apply", { count: chart.sizeOrder.length - 1 })}
        </Button>
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}

/**
 * Renders the grading dialog.
 *
 * @param props - Open state, the chart and handlers.
 * @returns The dialog.
 */
export function AutoGradeDialog({ open, dir, ...rest }: Readonly<AutoGradeDialogProps>): ReactElement {
  const t = useTranslations("sizeCharts.grade");
  return (
    <Dialog
      open={open}
      onOpenChange={rest.onOpenChange}
      dir={dir}
      width="wide"
      title={t("title", { base: rest.chart.baseSize })}
      description={t("subtitle")}
      closeLabel={t("close")}
    >
      {open ? <GradeForm {...rest} /> : null}
    </Dialog>
  );
}
