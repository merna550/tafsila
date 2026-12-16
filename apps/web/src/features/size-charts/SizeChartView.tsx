"use client";
/** The chosen chart with its editing state: connects the save function to the table and the export button. */
import type { WorkshopSizeChart } from "@tafsila/schemas";
import type { ReactElement } from "react";
import { SizeChartPanel } from "./components/SizeChartPanel";
import { downloadChartCsv } from "./hooks/download-chart-csv";
import { useCellEditing } from "./hooks/use-cell-editing";
import type { SizeChartActions } from "./model/chart-types";

/** Props for {@link SizeChartView}. */
interface SizeChartViewProps {
  /** The loaded chart. */
  readonly chart: WorkshopSizeChart;
  /** What the buttons do. */
  readonly actions: SizeChartActions;
  /** Opens the new-chart dialog on "start from the standard chart". */
  readonly onCopy: () => void;
  /** Called after a deletion. */
  readonly onDeleted: () => void;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * Renders the panel with the editing state of this chart.
 *
 * @param props - The chart, actions and handlers.
 * @returns The panel.
 */
export function SizeChartView(props: Readonly<SizeChartViewProps>): ReactElement {
  const { chart, actions } = props;
  const editing = useCellEditing(chart, actions.saveSizes);
  return <SizeChartPanel {...props} editing={editing} onExport={() => downloadChartCsv(chart)} />;
}
