"use client";
/** The chosen chart: title, actions (grade, export, copy, delete), the editable table and the note about ready sizes. */
import type { MeasurementField, WorkshopSizeChart } from "@tafsila/schemas";
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import type { CellEditing, SizeChartActions } from "../model/chart-types";
import { AutoGradeDialog } from "./AutoGradeDialog";
import { DeleteChartDialog } from "./DeleteChartDialog";
import { SizeChartTable } from "./SizeChartTable";

/** Props for {@link SizeChartPanel}. */
interface SizeChartPanelProps {
  /** The loaded chart. */
  readonly chart: WorkshopSizeChart;
  /** What the buttons do. */
  readonly actions: SizeChartActions;
  /** Opens the new-chart dialog on "start from the standard chart". */
  readonly onCopy: () => void;
  /** What is typed in the table and the save function. */
  readonly editing: CellEditing;
  /** Downloads the chart as CSV. */
  readonly onExport: () => void;
  /** Called after a deletion, so the screen picks another chart. */
  readonly onDeleted: () => void;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/** Props for {@link PanelButtons}. */
interface PanelButtonsProps {
  /** The chart. */
  readonly chart: WorkshopSizeChart;
  /** Opens the new-chart dialog. */
  readonly onCopy: () => void;
  /** Downloads the chart as CSV. */
  readonly onExport: () => void;
  /** Opens the grading dialog. */
  readonly onGrade: () => void;
  /** Opens the delete confirmation. */
  readonly onDelete: () => void;
}

/**
 * The buttons of the card: copy for the standard chart, grade and delete for hers, export for both.
 *
 * @param props - The chart and the handlers.
 * @returns The buttons.
 */
function PanelButtons({
  chart,
  onCopy,
  onExport,
  onGrade,
  onDelete,
}: Readonly<PanelButtonsProps>): ReactElement {
  const t = useTranslations("sizeCharts.chart");
  return (
    <div className="flex flex-wrap items-start gap-2">
      {chart.isSystem ? (
        <Button onClick={onCopy}>{t("copyEdit")}</Button>
      ) : (
        <>
          <Button variant="secondary" onClick={onGrade}>
            {t("autoGrade", { base: chart.baseSize })}
          </Button>
          <Button variant="dangerOutline" onClick={onDelete}>
            {t("delete")}
          </Button>
        </>
      )}
      <span className="flex flex-col gap-1">
        <Button variant="secondary" onClick={onExport}>
          {t("export")}
        </Button>
        <span className="text-xs text-muted">{t("exportNote")}</span>
      </span>
    </div>
  );
}

/**
 * Renders the chart card.
 *
 * @param props - The chart, actions and handlers.
 * @returns The card.
 */
export function SizeChartPanel({
  chart,
  actions,
  editing,
  onExport,
  onCopy,
  onDeleted,
  dir,
}: Readonly<SizeChartPanelProps>): ReactElement {
  const t = useTranslations("sizeCharts");
  const [grading, setGrading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  /**
   * Grades, then closes the dialog when it worked.
   *
   * @param steps - Millimetres per size step.
   */
  const apply = async (steps: Partial<Record<MeasurementField, number>>): Promise<void> => {
    if (await actions.grade(steps)) setGrading(false);
  };
  /** Deletes, then closes the dialog and tells the screen when it worked. */
  const remove = async (): Promise<void> => {
    if (!(await actions.remove())) return;
    setDeleting(false);
    onDeleted();
  };
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-surface p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">{chart.isSystem ? t("standard.title") : chart.name}</h2>
          <p className="text-sm text-muted">{t("chart.baseLine", { base: chart.baseSize })}</p>
        </div>
        <PanelButtons
          chart={chart}
          onCopy={onCopy}
          onExport={onExport}
          onGrade={() => setGrading(true)}
          onDelete={() => setDeleting(true)}
        />
      </div>
      <SizeChartTable key={chart.id} chart={chart} readOnly={chart.isSystem} editing={editing} />
      <p className="rounded-md bg-primary-soft p-3 text-sm text-primary">{t("chart.note")}</p>
      <AutoGradeDialog
        open={grading}
        onOpenChange={setGrading}
        chart={chart}
        onApply={(s) => void apply(s)}
        pending={actions.pending}
        dir={dir}
      />
      <DeleteChartDialog
        open={deleting}
        onOpenChange={setDeleting}
        name={chart.name}
        onConfirm={() => void remove()}
        pending={actions.pending}
        dir={dir}
      />
    </section>
  );
}
