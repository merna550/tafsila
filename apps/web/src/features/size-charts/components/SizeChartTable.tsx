"use client";
/** The chart as a table: measurements down, sizes across, a step column; cells are editable and save on blur. */
import type { MeasurementField, WorkshopSizeChart } from "@tafsila/schemas";
import { Table, type TableColumn } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { cellText, GRID_FIELDS, stepText } from "../model/chart-grid";
import type { CellEditing } from "../model/chart-types";
import { CellProblems } from "./CellProblems";
import { ChartCell } from "./ChartCell";

/** Props for {@link SizeChartTable}. */
interface SizeChartTableProps {
  /** The chart to show. */
  readonly chart: WorkshopSizeChart;
  /** True for the standard chart: cells are plain text. */
  readonly readOnly: boolean;
  /** What is typed, the problems and the save function. */
  readonly editing: CellEditing;
}

/** Everything the column builder needs. */
interface ColumnsInput extends SizeChartTableProps {
  /** Cells the server's rule messages are about ("size.field"). */
  readonly ruleKeys: ReadonlySet<string>;
  /** Translator of the chart texts. */
  readonly t: ReturnType<typeof useTranslations>;
  /** Translator of the measurement labels. */
  readonly labels: ReturnType<typeof useTranslations>;
}

/**
 * Builds the columns: measurement, one editable column per size (the base size tinted) and the step.
 *
 * @param input - The chart, editing state, rule cells and translators.
 * @returns The table columns.
 */
function chartColumns({
  chart,
  readOnly,
  editing,
  ruleKeys,
  t,
  labels,
}: Readonly<ColumnsInput>): readonly TableColumn<MeasurementField>[] {
  return [
    { id: "field", header: t("measurement"), rowHeader: true, sticky: true, cell: (field) => labels(field) },
    ...chart.sizeOrder.map((size): TableColumn<MeasurementField> => ({
      id: size,
      header: (
        <>
          {size}
          {size === chart.baseSize ? <span className="ms-1 text-primary">· {t("baseTag")}</span> : null}
        </>
      ),
      align: "center",
      highlight: size === chart.baseSize,
      cell: (field) => {
        const key = `${size}.${field}`;
        return (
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
        );
      },
    })),
    {
      id: "step",
      header: t("step"),
      cell: (field) => <span className="text-muted">{stepText(chart, field)}</span>,
    },
  ];
}

/**
 * Renders the table, keeps what is typed until it is saved and shows problems under it.
 *
 * @param props - The chart, read-only flag and the save function.
 * @returns The table with its messages.
 */
export function SizeChartTable(props: Readonly<SizeChartTableProps>): ReactElement {
  const { chart, readOnly, editing } = props;
  const t = useTranslations("sizeCharts.chart");
  const labels = useTranslations("measurements.labels");
  const ruleKeys = new Set(
    editing.issues.flatMap((issue) => issue.fields.map((field) => `${issue.size ?? ""}.${field}`)),
  );
  const columns = chartColumns({ ...props, ruleKeys, t, labels });
  return (
    <div className="flex flex-col gap-3">
      <Table
        caption={t("caption", { name: chart.name })}
        columns={columns}
        rows={GRID_FIELDS}
        getRowKey={(field) => field}
      />
      <p className="text-sm text-muted">{readOnly ? t("readOnly") : t("legend")}</p>
      <CellProblems editing={editing} />
    </div>
  );
}
