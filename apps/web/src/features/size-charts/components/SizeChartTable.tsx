"use client";
/** The chart as a table: measurements down, sizes across, a step column; cells are editable and save on blur. */
import type { MeasurementField, WorkshopSizeChart } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useCellEditing, type CellEditing, type CommitSizes } from "../hooks/use-cell-editing";
import { cellText, GRID_FIELDS, stepText } from "../model/chart-grid";
import { CellProblems } from "./CellProblems";
import { ChartCell } from "./ChartCell";

/** Props for {@link SizeChartTable}. */
interface SizeChartTableProps {
  /** The chart to show. */
  readonly chart: WorkshopSizeChart;
  /** True for the standard chart: cells are plain text. */
  readonly readOnly: boolean;
  /** Saves a changed chart. */
  readonly onCommit: CommitSizes;
}

/** Props for {@link ChartRow}. */
interface ChartRowProps extends SizeChartTableProps {
  /** The measurement of the row. */
  readonly field: MeasurementField;
  /** Editing state. */
  readonly editing: CellEditing;
  /** Cells the server's rule messages are about ("size.field"). */
  readonly ruleKeys: ReadonlySet<string>;
}

/**
 * The header row: measurement, one column per size (base marked) and the step.
 *
 * @param props - The chart.
 * @param props.chart - The chart.
 * @returns The header.
 */
function ChartHead({ chart }: Readonly<{ chart: WorkshopSizeChart }>): ReactElement {
  const t = useTranslations("sizeCharts.chart");
  return (
    <thead className="bg-background text-sm text-muted">
      <tr>
        <th scope="col" className="sticky start-0 z-10 bg-background p-3 text-start font-semibold">
          {t("measurement")}
        </th>
        {chart.sizeOrder.map((size) => (
          <th key={size} scope="col" className="p-3 text-center font-semibold">
            {size}
            {size === chart.baseSize ? <span className="ms-1 text-primary">· {t("baseTag")}</span> : null}
          </th>
        ))}
        <th scope="col" className="p-3 text-start font-semibold">
          {t("step")}
        </th>
      </tr>
    </thead>
  );
}

/**
 * One measurement row.
 *
 * @param props - The chart, the measurement and the editing state.
 * @returns The row.
 */
function ChartRow({ chart, field, readOnly, editing, ruleKeys }: Readonly<ChartRowProps>): ReactElement {
  const t = useTranslations("sizeCharts.chart");
  const labels = useTranslations("measurements.labels");
  return (
    <tr className="border-t border-line">
      <th scope="row" className="sticky start-0 z-10 bg-surface p-3 text-start font-semibold">
        {labels(field)}
      </th>
      {chart.sizeOrder.map((size) => {
        const key = `${size}.${field}`;
        return (
          <td key={size} className={`p-1 text-center ${size === chart.baseSize ? "bg-primary-soft" : ""}`}>
            <ChartCell
              value={editing.drafts[key] ?? cellText(chart.sizes, size, field)}
              label={t("cellLabel", { measurement: labels(field), size })}
              readOnly={readOnly}
              edited={chart.edited[size]?.includes(field) === true}
              editedLabel={t("editedTag")}
              invalid={key in editing.errors || ruleKeys.has(key)}
              onChange={(text) => editing.setDraft(key, text)}
              onBlur={(text) => void editing.commit(size, field, text)}
            />
          </td>
        );
      })}
      <td className="p-3 text-muted">{stepText(chart, field)}</td>
    </tr>
  );
}

/**
 * Renders the table, keeps what is typed until it is saved and shows problems under it.
 *
 * @param props - The chart, read-only flag and the save function.
 * @returns The table with its messages.
 */
export function SizeChartTable(props: Readonly<SizeChartTableProps>): ReactElement {
  const { chart, readOnly } = props;
  const t = useTranslations("sizeCharts.chart");
  const editing = useCellEditing(chart, props.onCommit);
  const ruleKeys = new Set(
    editing.issues.flatMap((issue) => issue.fields.map((field) => `${issue.size ?? ""}.${field}`)),
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-max border-collapse text-base">
          <caption className="sr-only">{t("caption", { name: chart.name })}</caption>
          <ChartHead chart={chart} />
          <tbody>
            {GRID_FIELDS.map((field) => (
              <ChartRow key={field} {...props} field={field} editing={editing} ruleKeys={ruleKeys} />
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted">{readOnly ? t("readOnly") : t("legend")}</p>
      <CellProblems editing={editing} />
    </div>
  );
}
